from django.db import models
from django.conf import settings

class Timesheet(models.Model):
    STATUS_CHOICES = (
        ('DRAFT', 'Draft'),
        ('SUBMITTED', 'Submitted'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
        ('REOPENED', 'Reopened'),
    )

    employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='timesheets'
    )
    department = models.ForeignKey(
        'departments.Department',
        on_delete=models.PROTECT,
        related_name='timesheets'
    )
    date = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='DRAFT')
    
    submitted_at = models.DateTimeField(null=True, blank=True)
    
    approved_at = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_timesheets'
    )
    
    rejected_at = models.DateTimeField(null=True, blank=True)
    rejected_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='rejected_timesheets'
    )
    rejection_reason = models.TextField(null=True, blank=True)
    
    reopened_at = models.DateTimeField(null=True, blank=True)
    reopened_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reopened_timesheets'
    )
    reopen_reason = models.TextField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('employee', 'date')
        ordering = ['-date']

    def __str__(self):
        return f"{self.employee.full_name} - {self.date} [{self.status}]"

class TimesheetEntry(models.Model):
    timesheet = models.ForeignKey(
        Timesheet,
        on_delete=models.CASCADE,
        related_name='entries'
    )
    date = models.DateField()  # Denormalized for convenience, should always equal timesheet.date
    start_time = models.TimeField()
    end_time = models.TimeField()
    so_project = models.ForeignKey(
        'projects.SOProject',
        on_delete=models.PROTECT,
        related_name='timesheet_entries'
    )
    total_hours = models.DecimalField(max_digits=5, decimal_places=2)
    remark = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.timesheet.employee.full_name} | {self.date} | {self.start_time}-{self.end_time} | {self.so_project.so_number}"

class ApprovalHistory(models.Model):
    ACTION_CHOICES = (
        ('SUBMIT', 'Submit'),
        ('APPROVE', 'Approve'),
        ('REJECT', 'Reject'),
        ('REOPEN', 'Reopen'),
        ('ADMIN_CORRECTION', 'Admin Correction'),
    )

    timesheet = models.ForeignKey(
        Timesheet,
        on_delete=models.CASCADE,
        related_name='approval_histories'
    )
    action = models.CharField(max_length=30, choices=ACTION_CHOICES)
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True
    )
    previous_status = models.CharField(max_length=20)
    new_status = models.CharField(max_length=20)
    comments = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.timesheet.employee.full_name} - {self.action} by {self.performed_by} at {self.created_at}"


class PayrollPeriod(models.Model):
    STATUS_CHOICES = (
        ('DRAFT', 'Draft / Calculation Pending'),
        ('FINALIZED', 'Finalized / Disbursed'),
    )

    name = models.CharField(max_length=150)
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='DRAFT')
    
    total_employees = models.PositiveIntegerField(default=0)
    total_regular_hours = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    total_ot_hours = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    total_dt_hours = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    
    total_gross_pay = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    total_deductions = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    total_net_payout = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    
    generated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-start_date']

    def __str__(self):
        return f"{self.name} ({self.start_date} to {self.end_date})"


class PayrollEntry(models.Model):
    payroll_period = models.ForeignKey(PayrollPeriod, on_delete=models.CASCADE, related_name='entries')
    employee = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='payroll_entries')
    
    working_days_count = models.PositiveIntegerField(default=0)
    regular_hours = models.DecimalField(max_digits=8, decimal_places=2, default=0.00)
    ot_hours = models.DecimalField(max_digits=8, decimal_places=2, default=0.00)
    dt_hours = models.DecimalField(max_digits=8, decimal_places=2, default=0.00)
    total_hours = models.DecimalField(max_digits=8, decimal_places=2, default=0.00)

    hourly_rate = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    ot_rate = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    dt_rate = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    
    base_pay = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    ot_pay = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    dt_pay = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    allowances = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    
    gross_pay = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    deductions = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    net_pay = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)

    applied_formula_name = models.CharField(max_length=255, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('payroll_period', 'employee')
        ordering = ['employee__first_name', 'employee__last_name']

    def __str__(self):
        return f"{self.employee.full_name} - {self.payroll_period.name} (Net: ₹{self.net_pay})"
