from django.db import models
from django.conf import settings

class AuditLog(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='audit_logs'
    )
    action = models.CharField(max_length=100)
    model_name = models.CharField(max_length=100, blank=True, null=True)
    record_id = models.CharField(max_length=50, blank=True, null=True)
    previous_data = models.JSONField(blank=True, null=True)
    new_data = models.JSONField(blank=True, null=True)
    reason = models.TextField(blank=True, null=True)
    ip_address = models.CharField(max_length=45, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        user_str = self.user.full_name if self.user else "System"
        return f"{user_str} | {self.action} at {self.created_at}"
