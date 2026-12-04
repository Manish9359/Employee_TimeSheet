from django.contrib.auth.models import AbstractUser
from django.db import models

class CostFormula(models.Model):
    CATEGORY_CHOICES = (
        ('TIME_CONVERSION', '⏱️ Clock-In & Time Conversion'),
        ('BREAK_DEDUCTION', '🥪 Break & Lunch Deductions'),
        ('OVERTIME_THRESHOLD', '⚡ Overtime Threshold Tracking'),
        ('SHIFT_DIFFERENTIAL', '🌙 Shift Differential & Special Hours'),
        ('PAYROLL_WAGE', '💰 Payroll Wage Multipliers'),
        ('CTC_DERIVATION', '🏢 Monthly CTC / Working Hours (HRM Standard)'),
        ('CUSTOM_EXPRESSION', '🧮 Custom Excel / Mathematical Formula'),
    )

    FORMULA_TYPE_CHOICES = (
        ('CTC_DIVISOR', 'Monthly CTC / Working Hours (HRM Standard)'),
        ('OVERHEAD_BURDEN', 'Base Rate + Department Overhead & Allowance'),
        ('BILLING_MARKUP', 'Hourly Rate + Profit Margin % (Billing Rate)'),
        ('OVERTIME_WAGE', 'Standard Pay + Overtime & Double-Time Multipliers'),
        ('EXCEL_FORMULA', 'Excel-Style Formula (=IF, =MAX, =MROUND, etc.)'),
        ('CUSTOM_EXPRESSION', 'Custom Mathematical Formula'),
    )

    name = models.CharField(max_length=150)
    category = models.CharField(max_length=30, choices=CATEGORY_CHOICES, default='CTC_DERIVATION')
    formula_type = models.CharField(max_length=30, choices=FORMULA_TYPE_CHOICES, default='CTC_DIVISOR')
    description = models.TextField(blank=True, default='')

    # Excel-style formula string (e.g. "=IF(daily_hours > 6, daily_hours - 0.5, daily_hours)")
    excel_formula = models.CharField(max_length=500, blank=True, default='')

    # Standard formula parameters
    working_days_office = models.IntegerField(default=22, help_text="Working days in a month for Office Staff (Sat/Sun off)")
    working_days_factory = models.IntegerField(default=26, help_text="Working days in a month for Factory Staff (Sun off only)")
    daily_work_hours = models.DecimalField(max_digits=4, decimal_places=2, default=8.50, help_text="Standard daily hours")
    overhead_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0.00, help_text="Department / company overhead burden percentage")
    fixed_allowance_hourly = models.DecimalField(max_digits=8, decimal_places=2, default=0.00, help_text="Fixed hourly allowance / benefit overhead")
    billing_markup_pct = models.DecimalField(max_digits=5, decimal_places=2, default=50.00, help_text="Client billing rate markup percentage")

    # Overtime multipliers
    ot_multiplier = models.DecimalField(max_digits=4, decimal_places=2, default=1.50, help_text="Time-and-a-half multiplier (default 1.5x)")
    dt_multiplier = models.DecimalField(max_digits=4, decimal_places=2, default=2.00, help_text="Double-time multiplier (default 2.0x)")

    # Legacy/Custom expression string
    custom_expression = models.CharField(max_length=500, blank=True, default='')

    # Scope targeting
    target_role = models.CharField(max_length=20, default='ALL', help_text="ALL, EMPLOYEE, DEPT_HEAD, ADMIN")
    target_staff_type = models.CharField(max_length=20, default='ALL', help_text="ALL, OFFICE, FACTORY")
    target_department = models.ForeignKey(
        'departments.Department',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='cost_formulas'
    )
    
    is_auto_apply = models.BooleanField(default=True, help_text="Auto-calculate hourly rate when employee CTC or shift updates")
    is_default = models.BooleanField(default=False, help_text="Default organization-wide costing rule")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['category', '-is_default', 'name']

    def __str__(self):
        return f"{self.name} ({self.get_category_display()})"


class User(AbstractUser):
    ROLE_CHOICES = (
        ('ADMIN', 'Admin'),
        ('DEPT_HEAD', 'Department Head'),
        ('EMPLOYEE', 'Employee'),
    )
    
    STAFF_TYPE_CHOICES = (
        ('OFFICE', 'Office Staff (Sat & Sun Off)'),
        ('FACTORY', 'Factory Staff (Sun Off Only)'),
    )
    
    employee_code = models.CharField(max_length=50, unique=True)
    full_name = models.CharField(max_length=150)
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='EMPLOYEE')
    staff_type = models.CharField(max_length=20, choices=STAFF_TYPE_CHOICES, default='OFFICE')
    department = models.ForeignKey(
        'departments.Department',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='employees'
    )
    is_first_login = models.BooleanField(default=True)
    plain_password = models.CharField(max_length=128, blank=True, null=True)
    
    # Financial Costing & HRM Rates
    monthly_ctc = models.DecimalField(max_digits=12, decimal_places=2, default=0.00, help_text="Monthly Cost to Company (CTC) in INR")
    hourly_rate = models.DecimalField(max_digits=10, decimal_places=2, default=0.00, help_text="Internal cost rate per hour")
    billing_rate = models.DecimalField(max_digits=10, decimal_places=2, default=0.00, help_text="Client billing rate per hour")
    currency = models.CharField(max_length=10, default='INR')
    applied_formula = models.ForeignKey(
        'accounts.CostFormula',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='applied_users'
    )
    
    REQUIRED_FIELDS = ['email', 'full_name', 'employee_code']

    def __str__(self):
        return f"{self.full_name} ({self.employee_code}) - {self.role}"

