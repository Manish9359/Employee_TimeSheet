from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import Notification
from .serializers import NotificationSerializer

class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'patch', 'delete', 'post', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Notification.objects.none()
        return Notification.objects.filter(recipient=user).order_by('-created_at')

    @action(detail=True, methods=['patch'], url_path='read')
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        notification.is_read = True
        notification.save()
        serializer = self.get_serializer(notification)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['patch', 'post'], url_path='mark-all-read')
    def mark_all_read(self, request):
        user = request.user
        count = Notification.objects.filter(recipient=user, is_read=False).update(is_read=True)
        return Response({"message": f"Marked {count} notifications as read.", "count": count}, status=status.HTTP_200_OK)

    @action(detail=False, methods=['delete', 'post'], url_path='clear-all')
    def clear_all(self, request):
        user = request.user
        deleted_count, _ = Notification.objects.filter(recipient=user).delete()
        return Response({"message": f"Cleared {deleted_count} notifications.", "count": deleted_count}, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], url_path='nudge-missing')
    def nudge_missing(self, request):
        """
        Admins or Department Heads can send a missing timesheet reminder nudge to employees.
        Payload: { "employee_ids": [1, 2, ...], "date_from": "2026-08-01", "date_to": "2026-08-18" }
        """
        user = request.user
        if user.role not in ['ADMIN', 'DEPT_HEAD'] and not user.is_superuser:
            return Response({"error": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)

        employee_ids = request.data.get('employee_ids', [])
        date_from = request.data.get('date_from', '')
        date_to = request.data.get('date_to', '')

        if not employee_ids:
            return Response({"error": "employee_ids array is required."}, status=status.HTTP_400_BAD_REQUEST)

        from accounts.models import User
        recipients = User.objects.filter(id__in=employee_ids)
        if user.role == 'DEPT_HEAD':
            recipients = recipients.filter(department=user.department)

        count = 0
        date_range_str = f" for period {date_from} to {date_to}" if (date_from and date_to) else ""
        for recipient in recipients:
            Notification.objects.create(
                recipient=recipient,
                title="Timesheet Submission Reminder",
                message=f"Reminder: You have unsubmitted timesheets{date_range_str}. Please review and submit your timesheets promptly.",
                type="WARNING"
            )
            count += 1

        return Response({
            "message": f"Sent timesheet reminder nudges to {count} employee(s).",
            "count": count
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], url_path='send-custom')
    def send_custom(self, request):
        """
        Admins (or Dept Heads) can broadcast or send custom notifications to users/departments.
        Payload:
        {
            "title": "System Update / Reminder",
            "message": "Full notification message text",
            "type": "INFO" | "WARNING" | "SUCCESS" | "DANGER",
            "target_scope": "all" | "department" | "role" | "users",
            "department_id": 1,
            "role": "EMPLOYEE" | "DEPT_HEAD",
            "user_ids": [1, 2, ...]
        }
        """
        user = request.user
        if user.role not in ['ADMIN', 'DEPT_HEAD'] and not user.is_superuser:
            return Response({"error": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)

        title = request.data.get('title', '').strip()
        message = request.data.get('message', '').strip()
        notif_type = request.data.get('type', 'INFO')
        target_scope = request.data.get('target_scope', 'all')
        department_id = request.data.get('department_id')
        target_role = request.data.get('role')
        user_ids = request.data.get('user_ids', [])

        if not title or not message:
            return Response({"error": "Notification Title and Message are required."}, status=status.HTTP_400_BAD_REQUEST)

        if notif_type not in ['INFO', 'SUCCESS', 'WARNING', 'DANGER']:
            notif_type = 'INFO'

        from accounts.models import User
        recipients = User.objects.filter(is_active=True)

        if user.role == 'DEPT_HEAD':
            recipients = recipients.filter(department=user.department)
            if target_scope == 'users' and user_ids:
                recipients = recipients.filter(id__in=user_ids)
        else:
            if target_scope == 'department' and department_id:
                recipients = recipients.filter(department_id=department_id)
            elif target_scope == 'role' and target_role:
                recipients = recipients.filter(role=target_role)
            elif target_scope == 'users' and user_ids:
                recipients = recipients.filter(id__in=user_ids)

        count = 0
        notifs_to_create = []
        for recipient in recipients:
            notifs_to_create.append(Notification(
                recipient=recipient,
                title=title,
                message=message,
                type=notif_type
            ))
            count += 1

        if notifs_to_create:
            Notification.objects.bulk_create(notifs_to_create)

        from audit.utils import log_action
        log_action(
            action="SEND_BROADCAST_NOTIFICATION",
            model_name="Notification",
            record_id=0,
            reason=f"Custom notification '{title}' sent by {user.username} to {count} recipient(s) [scope: {target_scope}]"
        )

        return Response({
            "message": f"Successfully delivered custom notification to {count} recipient(s).",
            "count": count
        }, status=status.HTTP_200_OK)
