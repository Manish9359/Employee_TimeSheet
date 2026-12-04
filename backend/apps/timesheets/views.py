from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from django.db import models, transaction
from django.forms.models import model_to_dict
from django.shortcuts import get_object_or_404
from audit.utils import log_action
from notifications.models import Notification
from accounts.permissions import IsAdmin, IsDepartmentHead, IsDepartmentHeadOrAdmin
from datetime import datetime
from django.core.exceptions import ValidationError

from .models import Timesheet, TimesheetEntry, ApprovalHistory
from .serializers import TimesheetSerializer, ApprovalHistorySerializer

def get_serializable_dict(instance):
    try:
        # Full serializable snapshot of timesheet and its entries
        d = model_to_dict(instance)
        # Convert non-serializable objects
        for k, v in list(d.items()):
            if not isinstance(v, (str, int, float, bool, type(None))):
                d[k] = str(v)
        # Include entry snapshots
        d['entries'] = [
            {
                'id': e.id,
                'start_time': e.start_time.strftime('%H:%M:%S'),
                'end_time': e.end_time.strftime('%H:%M:%S'),
                'so_project_id': e.so_project.id,
                'so_number': e.so_project.so_number,
                'total_hours': str(e.total_hours),
                'remark': e.remark
            } for e in instance.entries.all()
        ]
        return d
    except Exception:
        return {}

class TimesheetViewSet(viewsets.ModelViewSet):
    serializer_class = TimesheetSerializer

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Timesheet.objects.none()
            
        if user.role == 'ADMIN' or user.is_superuser:
            return Timesheet.objects.all()
        elif user.role == 'DEPT_HEAD':
            # Dept head sees all timesheets in their department plus their own
            return Timesheet.objects.filter(
                models.Q(department=user.department) | models.Q(employee=user)
            ).distinct()
        else:
            # Employee only sees their own timesheets
            return Timesheet.objects.filter(employee=user)

    def perform_create(self, serializer):
        timesheet = serializer.save()
        log_action(
            action="CREATE_TIMESHEET",
            model_name="Timesheet",
            record_id=timesheet.id,
            new_data=get_serializable_dict(timesheet),
            reason="Draft timesheet created by employee"
        )

    def perform_update(self, serializer):
        old_ts = self.get_object()
        previous_data = get_serializable_dict(old_ts)
        previous_status = old_ts.status
        
        # Get correction reason if Admin is modifying an approved timesheet
        reason = self.request.data.get('reason', 'Admin Correction')
        
        with transaction.atomic():
            timesheet = serializer.save()
            
            # If Admin modifies an Approved/Submitted record, log an Audit snapshot and history entry
            if previous_status in ['APPROVED', 'SUBMITTED'] and self.request.user.role == 'ADMIN':
                # Log to ApprovalHistory
                ApprovalHistory.objects.create(
                    timesheet=timesheet,
                    action='ADMIN_CORRECTION',
                    performed_by=self.request.user,
                    previous_status=previous_status,
                    new_status=timesheet.status,
                    comments=reason
                )
                
                # Log audit trail with snapshot
                log_action(
                    action="ADMIN_CORRECTION",
                    model_name="Timesheet",
                    record_id=timesheet.id,
                    previous_data=previous_data,
                    new_data=get_serializable_dict(timesheet),
                    reason=reason
                )
                
                # Notify Employee
                Notification.objects.create(
                    recipient=timesheet.employee,
                    title="Timesheet Corrected by Admin",
                    message=f"Your approved timesheet for {timesheet.date.strftime('%d-%b-%Y')} has been corrected by Admin. Reason: {reason}",
                    type="WARNING"
                )
            else:
                # Regular employee updates draft
                log_action(
                    action="UPDATE_TIMESHEET",
                    model_name="Timesheet",
                    record_id=timesheet.id,
                    previous_data=previous_data,
                    new_data=get_serializable_dict(timesheet),
                    reason="Timesheet draft updated by employee"
                )

    def perform_destroy(self, instance):
        user = self.request.user
        
        # Only allow delete if Draft or Rejected (or Admin)
        if user.role != 'ADMIN' and instance.status not in ['DRAFT', 'REJECTED']:
            return Response(
                {"error": "You can only delete Draft or Rejected timesheets."},
                status=status.HTTP_400_BAD_REQUEST
            )

        record_id = instance.id
        date_str = instance.date.strftime('%Y-%m-%d')
        previous_data = get_serializable_dict(instance)
        
        instance.delete()
        
        log_action(
            action="DELETE_TIMESHEET",
            model_name="Timesheet",
            record_id=record_id,
            previous_data=previous_data,
            reason=f"Timesheet for {date_str} deleted by user {user.username}"
        )

    # --- CUSTOM ACTIONS ---

    @action(detail=False, methods=['get'], url_path='validate-date')
    def validate_date(self, request):
        """Validate if a given date is editable for the current user.
        Returns JSON: {"editable": bool, "message": str}
        """
        user = request.user
        date_str = request.query_params.get('date')
        if not date_str:
            return Response({"editable": False, "message": "Date parameter missing."}, status=400)
        try:
            timesheet_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        except ValueError:
            return Response({"editable": False, "message": "Invalid date format."}, status=400)
        # Admin bypass
        if user.role == 'ADMIN':
            return Response({"editable": True, "message": "Admin can edit any date."})
        # Use existing validators
        from .validators import validate_submission_deadline
        try:
            validate_submission_deadline(user, timesheet_date)
            return Response({"editable": True, "message": "Date is within submission window."})
        except ValidationError as e:
            return Response({"editable": False, "message": str(e)})

    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        """
        Employee submits a timesheet draft/rejected record for approval.
        """
        timesheet = self.get_object()
        
        # Security & Role check: Only the owner (or Admin) can submit
        if request.user.role != 'ADMIN' and timesheet.employee != request.user:
            return Response({"error": "Unauthorized action."}, status=status.HTTP_403_FORBIDDEN)

        if timesheet.status not in ['DRAFT', 'REJECTED', 'REOPENED']:
            return Response(
                {"error": "Only Draft, Rejected, or Reopened timesheets can be submitted."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Validate deadline before submitting (unless Admin)
        if request.user.role != 'ADMIN':
            from .validators import validate_submission_deadline
            from django.core.exceptions import ValidationError
            try:
                validate_submission_deadline(timesheet.employee, timesheet.date)
            except ValidationError as e:
                return Response({"error": e.messages[0]}, status=status.HTTP_400_BAD_REQUEST)

        previous_status = timesheet.status
        with transaction.atomic():
            timesheet.status = 'SUBMITTED'
            timesheet.submitted_at = timezone.now()
            timesheet.save()

            # Record in history
            ApprovalHistory.objects.create(
                timesheet=timesheet,
                action='SUBMIT',
                performed_by=request.user,
                previous_status=previous_status,
                new_status='SUBMITTED',
                comments="Submitted for approval"
            )

            log_action(
                action="SUBMIT_TIMESHEET",
                model_name="Timesheet",
                record_id=timesheet.id,
                reason=f"Timesheet for {timesheet.date} submitted by {request.user.username}"
            )

            # Send Notification to Department Head or Admin
            if timesheet.employee.role == 'DEPT_HEAD':
                from accounts.models import User
                for admin_user in User.objects.filter(role='ADMIN', is_active=True):
                    Notification.objects.create(
                        recipient=admin_user,
                        title="Dept Head Timesheet Pending Approval",
                        message=f"Department Head {timesheet.employee.full_name} submitted a timesheet for {timesheet.date.strftime('%d-%b-%Y')} for approval.",
                        type="INFO"
                    )
            else:
                dept = timesheet.department
                if dept and dept.department_head:
                    Notification.objects.create(
                        recipient=dept.department_head,
                        title="Timesheet Pending Approval",
                        message=f"{timesheet.employee.full_name} submitted a timesheet for {timesheet.date.strftime('%d-%b-%Y')} for approval.",
                        type="INFO"
                    )

        serializer = self.get_serializer(timesheet)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        """
        Department Head or Admin approves a submitted timesheet.
        """
        timesheet = self.get_object()
        user = request.user

        # Prevent Department Heads from self-approving their own timesheets
        if user.role == 'DEPT_HEAD' and timesheet.employee == user:
            return Response(
                {"error": "Department Heads cannot approve their own timesheet. Your timesheet is reviewed and approved by the Administrator."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Security & Role check: Only Department Head of the same department, or Admin, can approve
        is_dept_head = (user.role == 'DEPT_HEAD' and timesheet.department == user.department)
        is_admin = (user.role == 'ADMIN' or user.is_superuser)

        if not (is_dept_head or is_admin):
            return Response(
                {"error": "You do not have permission to approve timesheets for this department."},
                status=status.HTTP_403_FORBIDDEN
            )

        if timesheet.status != 'SUBMITTED':
            return Response(
                {"error": "Only Submitted timesheets can be approved."},
                status=status.HTTP_400_BAD_REQUEST
            )

        previous_status = timesheet.status
        comments = request.data.get('comments', 'Approved')

        with transaction.atomic():
            timesheet.status = 'APPROVED'
            timesheet.approved_at = timezone.now()
            timesheet.approved_by = user
            timesheet.save()

            # Record in history
            ApprovalHistory.objects.create(
                timesheet=timesheet,
                action='APPROVE',
                performed_by=user,
                previous_status=previous_status,
                new_status='APPROVED',
                comments=comments
            )

            log_action(
                action="APPROVE_TIMESHEET",
                model_name="Timesheet",
                record_id=timesheet.id,
                reason=f"Timesheet for {timesheet.date} approved by {user.username}. Comment: {comments}"
            )

            # Send Notification to Employee
            Notification.objects.create(
                recipient=timesheet.employee,
                title="Timesheet Approved",
                message=f"Your timesheet for {timesheet.date.strftime('%d-%b-%Y')} has been approved by {user.full_name}.",
                type="SUCCESS"
            )

        serializer = self.get_serializer(timesheet)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        """
        Department Head or Admin rejects a submitted timesheet with reason.
        """
        timesheet = self.get_object()
        user = request.user
        rejection_reason = request.data.get('reason')

        if not rejection_reason:
            return Response(
                {"error": "Rejection reason is required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Security check: Only same Department Head or Admin
        is_dept_head = (user.role == 'DEPT_HEAD' and timesheet.department == user.department)
        is_admin = (user.role == 'ADMIN' or user.is_superuser)

        if not (is_dept_head or is_admin):
            return Response(
                {"error": "You do not have permission to reject timesheets for this department."},
                status=status.HTTP_403_FORBIDDEN
            )

        if timesheet.status != 'SUBMITTED':
            return Response(
                {"error": "Only Submitted timesheets can be rejected."},
                status=status.HTTP_400_BAD_REQUEST
            )

        previous_status = timesheet.status

        with transaction.atomic():
            timesheet.status = 'REJECTED'
            timesheet.rejected_at = timezone.now()
            timesheet.rejected_by = user
            timesheet.rejection_reason = rejection_reason
            timesheet.save()

            # Record in history
            ApprovalHistory.objects.create(
                timesheet=timesheet,
                action='REJECT',
                performed_by=user,
                previous_status=previous_status,
                new_status='REJECTED',
                comments=rejection_reason
            )

            log_action(
                action="REJECT_TIMESHEET",
                model_name="Timesheet",
                record_id=timesheet.id,
                reason=f"Timesheet for {timesheet.date} rejected by {user.username}. Reason: {rejection_reason}"
            )

            # Send Notification to Employee
            Notification.objects.create(
                recipient=timesheet.employee,
                title="Timesheet Rejected",
                message=f"Your timesheet for {timesheet.date.strftime('%d-%b-%Y')} was rejected. Reason: {rejection_reason}",
                type="DANGER"
            )

        serializer = self.get_serializer(timesheet)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def reopen(self, request, pk=None):
        """
        Admin reopens an approved/submitted timesheet for modifications. Reason is required.
        """
        timesheet = self.get_object()
        user = request.user
        reopen_reason = request.data.get('reason')

        if user.role != 'ADMIN' and not user.is_superuser:
            return Response(
                {"error": "Only administrators can reopen timesheets."},
                status=status.HTTP_403_FORBIDDEN
            )

        if not reopen_reason:
            return Response(
                {"error": "Reopen reason is required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        previous_status = timesheet.status

        with transaction.atomic():
            timesheet.status = 'REOPENED'
            timesheet.reopened_at = timezone.now()
            timesheet.reopened_by = user
            timesheet.reopen_reason = reopen_reason
            timesheet.save()

            # Record in history
            ApprovalHistory.objects.create(
                timesheet=timesheet,
                action='REOPEN',
                performed_by=user,
                previous_status=previous_status,
                new_status='REOPENED',
                comments=reopen_reason
            )

            log_action(
                action="REOPEN_TIMESHEET",
                model_name="Timesheet",
                record_id=timesheet.id,
                reason=f"Timesheet for {timesheet.date} reopened by {user.username}. Reason: {reopen_reason}"
            )

            # Send Notification to Employee
            Notification.objects.create(
                recipient=timesheet.employee,
                title="Timesheet Reopened by Admin",
                message=f"Your timesheet for {timesheet.date.strftime('%d-%b-%Y')} has been reopened by Admin. Reason: {reopen_reason}",
                type="WARNING"
            )

        serializer = self.get_serializer(timesheet)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'], url_path='audit-history')
    def audit_history(self, request, pk=None):
        """
        Retrieves the approval/audit history of status transitions for this timesheet.
        """
        timesheet = self.get_object()
        histories = timesheet.approval_histories.all().order_by('created_at')
        serializer = ApprovalHistorySerializer(histories, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], url_path='bulk-approve')
    def bulk_approve(self, request):
        """
        Department Head or Admin approves multiple submitted timesheets in one action.
        Payload: { "timesheet_ids": [1, 2, 3], "comments": "Bulk Approved" }
        """
        user = request.user
        timesheet_ids = request.data.get('timesheet_ids', [])
        comments = request.data.get('comments', 'Bulk Approved')

        if not timesheet_ids:
            return Response({"error": "timesheet_ids array is required."}, status=status.HTTP_400_BAD_REQUEST)

        # Scoping
        qs = Timesheet.objects.filter(id__in=timesheet_ids, status='SUBMITTED')
        if user.role == 'DEPT_HEAD':
            qs = qs.filter(department=user.department)
        elif user.role != 'ADMIN' and not user.is_superuser:
            return Response({"error": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)

        approved_count = 0
        with transaction.atomic():
            now = timezone.now()
            for ts in qs:
                previous_status = ts.status
                ts.status = 'APPROVED'
                ts.approved_at = now
                ts.approved_by = user
                ts.save(update_fields=['status', 'approved_at', 'approved_by', 'updated_at'])

                ApprovalHistory.objects.create(
                    timesheet=ts,
                    action='APPROVE',
                    performed_by=user,
                    previous_status=previous_status,
                    new_status='APPROVED',
                    comments=comments
                )

                Notification.objects.create(
                    recipient=ts.employee,
                    title="Timesheet Approved",
                    message=f"Your timesheet for {ts.date.strftime('%d-%b-%Y')} has been approved.",
                    type="SUCCESS"
                )
                approved_count += 1

            log_action(
                action="BULK_APPROVE_TIMESHEETS",
                model_name="Timesheet",
                record_id=0,
                reason=f"Bulk approved {approved_count} timesheets by {user.username}."
            )

        return Response({
            "message": f"Successfully approved {approved_count} timesheet(s).",
            "approved_count": approved_count
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], url_path='bulk-reject')
    def bulk_reject(self, request):
        """
        Department Head or Admin rejects multiple submitted timesheets with a reason.
        Payload: { "timesheet_ids": [1, 2, 3], "reason": "Requires correction" }
        """
        user = request.user
        timesheet_ids = request.data.get('timesheet_ids', [])
        reason = request.data.get('reason')

        if not timesheet_ids or not reason:
            return Response({"error": "timesheet_ids and reason are required."}, status=status.HTTP_400_BAD_REQUEST)

        # Scoping
        qs = Timesheet.objects.filter(id__in=timesheet_ids, status='SUBMITTED')
        if user.role == 'DEPT_HEAD':
            qs = qs.filter(department=user.department)
        elif user.role != 'ADMIN' and not user.is_superuser:
            return Response({"error": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)

        rejected_count = 0
        with transaction.atomic():
            now = timezone.now()
            for ts in qs:
                previous_status = ts.status
                ts.status = 'REJECTED'
                ts.rejected_at = now
                ts.rejected_by = user
                ts.rejection_reason = reason
                ts.save(update_fields=['status', 'rejected_at', 'rejected_by', 'rejection_reason', 'updated_at'])

                ApprovalHistory.objects.create(
                    timesheet=ts,
                    action='REJECT',
                    performed_by=user,
                    previous_status=previous_status,
                    new_status='REJECTED',
                    comments=reason
                )

                Notification.objects.create(
                    recipient=ts.employee,
                    title="Timesheet Rejected",
                    message=f"Your timesheet for {ts.date.strftime('%d-%b-%Y')} was rejected. Reason: {reason}",
                    type="DANGER"
                )
                rejected_count += 1

            log_action(
                action="BULK_REJECT_TIMESHEETS",
                model_name="Timesheet",
                record_id=0,
                reason=f"Bulk rejected {rejected_count} timesheets by {user.username}. Reason: {reason}"
            )

        return Response({
            "message": f"Successfully rejected {rejected_count} timesheet(s).",
            "rejected_count": rejected_count
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='previous-day-entries')
    def previous_day_entries(self, request):
        """
        Retrieves the most recent previous timesheet entries for the logged-in employee.
        """
        user = request.user
        current_date_str = request.query_params.get('date')
        if not current_date_str:
            return Response({"error": "date parameter is required"}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            curr_date = timezone.datetime.strptime(current_date_str, '%Y-%m-%d').date()
        except ValueError:
            return Response({"error": "Invalid date format"}, status=status.HTTP_400_BAD_REQUEST)

        prev_ts = Timesheet.objects.filter(
            employee=user,
            date__lt=curr_date
        ).order_by('-date').first()

        if not prev_ts:
            return Response({"entries": [], "source_date": None}, status=status.HTTP_200_OK)

        entries = TimesheetEntry.objects.filter(timesheet=prev_ts).select_related('so_project')
        data = []
        for e in entries:
            data.append({
                'so_project': e.so_project.id,
                'so_number': e.so_project.so_number,
                'client_name': e.so_project.client_name,
                'project_name': e.so_project.project_name,
                'start_time': e.start_time.strftime('%H:%M'),
                'end_time': e.end_time.strftime('%H:%M'),
                'total_hours': str(e.total_hours),
                'remark': e.remark
            })

        return Response({
            "entries": data,
            "source_date": prev_ts.date.strftime('%Y-%m-%d')
        }, status=status.HTTP_200_OK)
