from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction
from django.contrib.auth import get_user_model
from django.forms.models import model_to_dict
from audit.utils import log_action
from notifications.models import Notification
from accounts.permissions import IsAdmin

from .models import Holiday, SystemSettings, DateControl
from .serializers import HolidaySerializer, SystemSettingsSerializer, DateControlSerializer

User = get_user_model()

def get_serializable_dict(instance):
    try:
        d = model_to_dict(instance)
        for k, v in list(d.items()):
            if not isinstance(v, (str, int, float, bool, type(None))):
                d[k] = str(v)
        return d
    except Exception:
        return {}

class HolidayViewSet(viewsets.ModelViewSet):
    queryset = Holiday.objects.all().order_by('date')
    serializer_class = HolidaySerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.IsAuthenticated()]
        return [IsAdmin()]

    def perform_create(self, serializer):
        holiday = serializer.save()
        log_action(
            action="CREATE_HOLIDAY",
            model_name="Holiday",
            record_id=holiday.id,
            new_data=get_serializable_dict(holiday),
            reason=f"Holiday {holiday.name} created by administrator"
        )

    def perform_update(self, serializer):
        old_holiday = self.get_object()
        previous_data = get_serializable_dict(old_holiday)
        
        holiday = serializer.save()
        
        log_action(
            action="UPDATE_HOLIDAY",
            model_name="Holiday",
            record_id=holiday.id,
            previous_data=previous_data,
            new_data=get_serializable_dict(holiday),
            reason=f"Holiday {holiday.name} updated by administrator"
        )

    def perform_destroy(self, instance):
        record_id = instance.id
        name = instance.name
        previous_data = get_serializable_dict(instance)
        
        instance.delete()
        
        log_action(
            action="DELETE_HOLIDAY",
            model_name="Holiday",
            record_id=record_id,
            previous_data=previous_data,
            reason=f"Holiday {name} deleted by administrator"
        )

class SystemSettingsViewSet(viewsets.GenericViewSet):
    serializer_class = SystemSettingsSerializer

    def get_permissions(self):
        if self.request.method == 'GET':
            return [permissions.AllowAny()]
        return [IsAdmin()]

    def get_object(self):
        obj, created = SystemSettings.objects.get_or_create(id=1)
        return obj

    @action(detail=False, methods=['get', 'put', 'patch'], url_path='current')
    def current(self, request):
        instance = self.get_object()
        if request.method == 'GET':
            serializer = self.get_serializer(instance)
            return Response(serializer.data)
        else:
            previous_data = get_serializable_dict(instance)
            serializer = self.get_serializer(instance, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()
            log_action(
                action="UPDATE_SETTINGS",
                model_name="SystemSettings",
                record_id=instance.id,
                previous_data=previous_data,
                new_data=serializer.data,
                reason="System settings updated by administrator"
            )
            return Response(serializer.data)

class DateControlViewSet(viewsets.ModelViewSet):
    queryset = DateControl.objects.all().order_by('-reopened_at')
    serializer_class = DateControlSerializer
    permission_classes = [IsAdmin]

    @action(detail=False, methods=['post'], url_path='reopen')
    def reopen(self, request):
        """
        Reopens a date with specified scope (single employee, department, or organization-wide) and reason.
        """
        date_str = request.data.get('date')
        reason = request.data.get('reason')
        employee_id = request.data.get('employee')
        department_id = request.data.get('department')

        if not date_str or not reason:
            return Response(
                {"error": "Date and Reopen Reason are required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():
            # Create the DateControl record
            reopen_record = DateControl.objects.create(
                date=date_str,
                employee_id=employee_id,
                department_id=department_id,
                is_reopened=True,
                reopened_by=request.user,
                reason=reason
            )

            # Determine who to notify
            recipients = []
            if employee_id:
                emp = User.objects.get(id=employee_id)
                recipients.append(emp)
                notify_msg = f"Your timesheet submission for date {date_str} has been reopened by Admin. Reason: {reason}"
            elif department_id:
                employees = User.objects.filter(department_id=department_id, is_active=True)
                recipients.extend(employees)
                notify_msg = f"Timesheet submission for date {date_str} has been reopened for your department by Admin. Reason: {reason}"
            else:
                employees = User.objects.filter(is_active=True)
                recipients.extend(employees)
                notify_msg = f"Timesheet submission for date {date_str} has been reopened organization-wide by Admin. Reason: {reason}"

            # Auto-reopen existing submitted/approved timesheets for this date
            from timesheets.models import Timesheet, ApprovalHistory
            ts_qs = Timesheet.objects.filter(date=date_str, status__in=['SUBMITTED', 'APPROVED'])
            if employee_id:
                ts_qs = ts_qs.filter(employee_id=employee_id)
            elif department_id:
                ts_qs = ts_qs.filter(department_id=department_id)

            for ts in ts_qs:
                prev_status = ts.status
                ts.status = 'REOPENED'
                ts.reopened_at = timezone.now()
                ts.reopened_by = request.user
                ts.reopen_reason = reason
                ts.save()

                ApprovalHistory.objects.create(
                    timesheet=ts,
                    action='REOPEN',
                    performed_by=request.user,
                    previous_status=prev_status,
                    new_status='REOPENED',
                    comments=f"Reopened via Admin Date Control: {reason}"
                )

            # Create in-app notifications
            for recipient in recipients:
                Notification.objects.create(
                    recipient=recipient,
                    title="Submission Date Reopened",
                    message=notify_msg,
                    type="WARNING"
                )

            log_action(
                action="REOPEN_DATE",
                model_name="DateControl",
                record_id=reopen_record.id,
                new_data=get_serializable_dict(reopen_record),
                reason=f"Date {date_str} reopened. Reason: {reason}"
            )

        serializer = self.get_serializer(reopen_record)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], url_path='close')
    def close(self, request, pk=None):
        """
        Closes a previously reopened date record.
        """
        reopen_record = self.get_object()
        
        with transaction.atomic():
            reopen_record.is_reopened = False
            reopen_record.save()

            log_action(
                action="CLOSE_DATE",
                model_name="DateControl",
                record_id=reopen_record.id,
                reason=f"Reopened date {reopen_record.date} closed by administrator"
            )

        serializer = self.get_serializer(reopen_record)
        return Response(serializer.data, status=status.HTTP_200_OK)
