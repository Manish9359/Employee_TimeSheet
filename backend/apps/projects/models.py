from django.db import models
from django.conf import settings

class SOProject(models.Model):
    STATUS_CHOICES = (
        ('ACTIVE', 'Active'),
        ('INACTIVE', 'Inactive'),
        ('ARCHIVED', 'Archived'),
    )
    
    so_number = models.CharField(max_length=50, unique=True)
    client_name = models.CharField(max_length=150)
    project_name = models.CharField(max_length=150)
    description = models.TextField(blank=True, null=True)
    department = models.ForeignKey(
        'departments.Department',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='projects'
    )
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='ACTIVE')
    budget_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0.00, help_text="Total financial budget amount in INR")
    budget_hours = models.DecimalField(max_digits=10, decimal_places=2, default=0.00, help_text="Allocated man-hours")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_projects'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='updated_projects'
    )
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.so_number} | {self.client_name} - {self.project_name}"

class UserSOAssignment(models.Model):
    STATUS_CHOICES = (
        ('ACTIVE', 'Active'),
        ('INACTIVE', 'Inactive'),
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='so_assignments'
    )
    so_project = models.ForeignKey(
        SOProject,
        on_delete=models.CASCADE,
        related_name='user_assignments'
    )
    valid_from = models.DateField()
    valid_until = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='ACTIVE')
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='assigned_so_assignments'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        # Prevent duplicate active assignments
        unique_together = ('user', 'so_project')

    def __str__(self):
        return f"{self.user.full_name} -> {self.so_project.so_number} ({self.valid_from} to {self.valid_until})"
