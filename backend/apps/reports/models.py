from django.db import models
from django.conf import settings

class CustomReportTemplate(models.Model):
    ENTITY_CHOICES = (
        ('TIMESHEET_ENTRY', 'Detailed Timesheet Entries'),
        ('EMPLOYEE_SUMMARY', 'Employee Aggregations & Costs'),
        ('PROJECT_FINANCIAL', 'Project & Client Financials'),
        ('DEPARTMENT_SUMMARY', 'Department Hours & Headcount'),
    )

    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    primary_entity = models.CharField(max_length=50, choices=ENTITY_CHOICES, default='TIMESHEET_ENTRY')
    selected_columns = models.JSONField(default=list, help_text="List of column field keys to include in report")
    filters = models.JSONField(default=dict, blank=True, help_text="Configured filter parameters")
    group_by = models.CharField(max_length=50, blank=True, default='none')
    sort_by = models.CharField(max_length=50, blank=True, default='-date')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='saved_custom_reports')
    is_public = models.BooleanField(default=True, help_text="Visible to all Admins & Dept Heads")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'custom_report_templates'
        ordering = ['-updated_at']

    def __str__(self):
        return f"{self.name} ({self.get_primary_entity_display()})"
