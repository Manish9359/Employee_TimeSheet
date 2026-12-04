from rest_framework import serializers
from django.db import transaction
from django.core.exceptions import ValidationError
from datetime import datetime, date, time
from django.utils import timezone

from .models import Timesheet, TimesheetEntry, ApprovalHistory
from .validators import validate_time_overlap, validate_so_assignment, validate_submission_deadline
from projects.models import SOProject
from accounts.serializers import UserSerializer

class TimesheetEntrySerializer(serializers.ModelSerializer):
    so_number = serializers.CharField(source='so_project.so_number', read_only=True)
    client_name = serializers.CharField(source='so_project.client_name', read_only=True)
    project_name = serializers.CharField(source='so_project.project_name', read_only=True)

    class Meta:
        model = TimesheetEntry
        fields = [
            'id', 'start_time', 'end_time', 'so_project',
            'so_number', 'client_name', 'project_name',
            'total_hours', 'remark'
        ]
        read_only_fields = ['id', 'total_hours']

class TimesheetSerializer(serializers.ModelSerializer):
    entries = TimesheetEntrySerializer(many=True)
    employee_name = serializers.CharField(source='employee.full_name', read_only=True)
    employee_code = serializers.CharField(source='employee.employee_code', read_only=True)
    department_name = serializers.CharField(source='department.name', read_only=True)
    department_code = serializers.CharField(source='department.code', read_only=True)
    approved_by_name = serializers.CharField(source='approved_by.full_name', read_only=True)
    rejected_by_name = serializers.CharField(source='rejected_by.full_name', read_only=True)
    reopened_by_name = serializers.CharField(source='reopened_by.full_name', read_only=True)
    total_hours_sum = serializers.SerializerMethodField()

    class Meta:
        model = Timesheet
        fields = [
            'id', 'employee', 'employee_name', 'employee_code',
            'department', 'department_name', 'department_code',
            'date', 'status', 'entries', 'total_hours_sum',
            'submitted_at', 'approved_at', 'approved_by', 'approved_by_name',
            'rejected_at', 'rejected_by', 'rejected_by_name', 'rejection_reason',
            'reopened_at', 'reopened_by', 'reopened_by_name', 'reopen_reason',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'employee', 'department', 'status', 'submitted_at',
            'approved_at', 'approved_by', 'rejected_at', 'rejected_by',
            'reopened_at', 'reopened_by', 'created_at', 'updated_at'
        ]

    def get_total_hours_sum(self, obj):
        # Dynamically aggregate hours
        return sum(entry.total_hours for entry in obj.entries.all())

    def validate(self, attrs):
        request = self.context.get('request')
        employee = request.user if request else None
        
        # In case we are editing an existing timesheet, get employee from instance
        if self.instance:
            employee = self.instance.employee
            timesheet_date = self.instance.date
        else:
            timesheet_date = attrs.get('date')

        # Admin bypasses most user validations, but we still check overlaps and dates
        is_admin = employee.role == 'ADMIN' if employee else False

        # Validate date deadline (unless admin)
        if not is_admin:
            try:
                validate_submission_deadline(employee, timesheet_date)
            except ValidationError as e:
                raise serializers.ValidationError({"date": e.messages})

        # Validate nested entries
        entries_data = attrs.get('entries', [])
        if not entries_data and not self.instance:
            raise serializers.ValidationError({"entries": "At least one timesheet entry is required."})

        # Validate entries internal overlaps & SO assignments
        validated_entries = []
        for idx, entry_data in enumerate(entries_data):
            start_time = entry_data.get('start_time')
            end_time = entry_data.get('end_time')
            so_project = entry_data.get('so_project')

            if start_time >= end_time:
                raise serializers.ValidationError(
                    {f"entries[{idx}].end_time": "End time must be after start time."}
                )

            # Check active SO assignment (unless Admin)
            if not is_admin:
                try:
                    validate_so_assignment(employee, so_project, timesheet_date)
                except ValidationError as e:
                    raise serializers.ValidationError({f"entries[{idx}].so_project": e.messages})

            # Check internal overlaps (among the submitted entries list)
            for prev_idx, prev_entry in enumerate(validated_entries):
                if (prev_entry['start_time'] < end_time) and (prev_entry['end_time'] > start_time):
                    raise serializers.ValidationError(
                        {f"entries[{idx}].time": f"Row {idx+1} overlaps with row {prev_idx+1}."}
                    )

            # Compute hours
            dt1 = datetime.combine(date.today(), start_time)
            dt2 = datetime.combine(date.today(), end_time)
            total_hours = (dt2 - dt1).total_seconds() / 3600.0
            
            validated_entries.append({
                'start_time': start_time,
                'end_time': end_time,
                'so_project': so_project,
                'total_hours': total_hours,
                'remark': entry_data.get('remark', '')
            })
            
        attrs['validated_entries'] = validated_entries
        return attrs

    def create(self, validated_data):
        validated_entries = validated_data.pop('validated_entries', [])
        validated_data.pop('entries', None)
        
        request = self.context.get('request')
        employee = request.user
        
        # User automatic details
        department = employee.department
        if not department and employee.role != 'ADMIN':
            raise serializers.ValidationError("You must be assigned to a department to create a timesheet.")

        with transaction.atomic():
            # Check if timesheet already exists for this date and employee
            existing_ts = Timesheet.objects.filter(employee=employee, date=validated_data['date']).first()
            if existing_ts:
                raise serializers.ValidationError(
                    {"date": f"A timesheet for {validated_data['date']} already exists."}
                )

            timesheet = Timesheet.objects.create(
                employee=employee,
                department=department,
                status='DRAFT',
                **validated_data
            )
            
            for entry_data in validated_entries:
                TimesheetEntry.objects.create(
                    timesheet=timesheet,
                    date=timesheet.date,
                    **entry_data
                )
            
        return timesheet

    def update(self, instance, validated_data):
        validated_entries = validated_data.pop('validated_entries', [])
        validated_data.pop('entries', None)

        request = self.context.get('request')
        user = request.user if request else None

        # Lock validations: Employees cannot edit if it is not Draft or Rejected
        # (unless Date Reopened and timesheet status is Reopened)
        if user and user.role != 'ADMIN':
            if instance.status not in ['DRAFT', 'REJECTED', 'REOPENED']:
                raise serializers.ValidationError(
                    "You cannot edit this timesheet because it is currently locked (status: %s)." % instance.status
                )

        with transaction.atomic():
            # Standard header fields update (if any)
            instance.date = validated_data.get('date', instance.date)
            instance.save()

            # Delete old entries and replace them
            instance.entries.all().delete()
            for entry_data in validated_entries:
                TimesheetEntry.objects.create(
                    timesheet=instance,
                    date=instance.date,
                    **entry_data
                )

        return instance

class ApprovalHistorySerializer(serializers.ModelSerializer):
    performed_by_name = serializers.CharField(source='performed_by.full_name', read_only=True)
    performed_by_role = serializers.CharField(source='performed_by.role', read_only=True)

    class Meta:
        model = ApprovalHistory
        fields = [
            'id', 'action', 'performed_by', 'performed_by_name', 'performed_by_role',
            'previous_status', 'new_status', 'comments', 'created_at'
        ]
