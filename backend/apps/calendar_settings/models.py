from django.db import models
from django.conf import settings

class Holiday(models.Model):
    date = models.DateField(unique=True)
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True, null=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['date']

    def __str__(self):
        return f"{self.date}: {self.name}"

class SystemSettings(models.Model):
    # Singleton settings model
    deadline_offset_days = models.IntegerField(default=1, help_text="Number of days after the timesheet date when it is due.")
    deadline_time = models.TimeField(default="12:00:00", help_text="Deadline time on the due day.")
    daily_hour_threshold = models.DecimalField(max_digits=4, decimal_places=2, default=12.00, help_text="Display warning if daily hours exceed this.")
    working_days_mask = models.CharField(max_length=20, default="1,2,3,4,5", help_text="Comma-separated integers representing working days (1=Mon, 7=Sun).")
    is_deadline_enabled = models.BooleanField(default=True)

    # Company Branding & Identity
    portal_title = models.CharField(max_length=150, default="TimeSheet Portal", blank=True, help_text="Title shown beside logo in navigation & portal")
    company_name = models.CharField(max_length=200, default="TimeSheet Enterprise")
    company_tagline = models.CharField(max_length=255, default="Enterprise Resource Planning & Timesheet Portal", blank=True)
    company_logo_url = models.TextField(blank=True, default="", help_text="Image URL or Base64 data URI for company logo")
    company_favicon_url = models.TextField(blank=True, default="", help_text="Image URL or Base64 data URI for browser tab favicon")
    primary_color = models.CharField(max_length=30, default="#4f46e5", blank=True, help_text="Hex code of primary brand color")
    secondary_color = models.CharField(max_length=30, default="#06b6d4", blank=True, help_text="Hex code of secondary brand accent color")
    
    # Company Address & Contact Information
    company_address_line1 = models.CharField(max_length=255, blank=True, default="")
    company_address_line2 = models.CharField(max_length=255, blank=True, default="")
    company_city = models.CharField(max_length=100, blank=True, default="")
    company_state = models.CharField(max_length=100, blank=True, default="")
    company_pincode = models.CharField(max_length=30, blank=True, default="")
    company_country = models.CharField(max_length=100, blank=True, default="India")
    company_phone = models.CharField(max_length=50, blank=True, default="")
    company_email = models.EmailField(blank=True, default="")
    company_website = models.CharField(max_length=200, blank=True, default="")

    # Company Standards & Statutory / Tax Identifiers
    company_tax_id = models.CharField(max_length=100, blank=True, default="", help_text="GSTIN / VAT / Tax ID")
    company_reg_number = models.CharField(max_length=100, blank=True, default="", help_text="CIN / Business Registration No.")

    # User Defined Standard Custom Fields
    custom_field_1_label = models.CharField(max_length=100, blank=True, default="Plant / Branch Code")
    custom_field_1_value = models.CharField(max_length=200, blank=True, default="")
    custom_field_2_label = models.CharField(max_length=100, blank=True, default="ISO Certification")
    custom_field_2_value = models.CharField(max_length=200, blank=True, default="")

    # Report Customization
    report_header_text = models.CharField(max_length=255, default="Official Timesheet & Utilization Record", blank=True)
    report_footer_text = models.TextField(default="This is a computer-generated official document. Certified for organizational payroll and client project billing.", blank=True)
    report_signoff_designation = models.CharField(max_length=150, default="Department Head / Authorized Signatory", blank=True)

    def __str__(self):
        return f"{self.company_name} Configurations"

    class Meta:
        verbose_name = "System Settings"
        verbose_name_plural = "System Settings"

class DateControl(models.Model):
    date = models.DateField()
    employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='date_reopenings'
    )
    department = models.ForeignKey(
        'departments.Department',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='date_reopenings'
    )
    is_reopened = models.BooleanField(default=True)
    reopened_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='reopened_dates'
    )
    reopened_at = models.DateTimeField(auto_now_add=True)
    reason = models.TextField()

    def __str__(self):
        scope = "Global"
        if self.employee:
            scope = f"User: {self.employee.username}"
        elif self.department:
            scope = f"Dept: {self.department.code}"
        return f"Date Reopen: {self.date} ({scope}) by {self.reopened_by.username if self.reopened_by else 'System'}"


class ShiftType(models.Model):
    code = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=150)
    start_time = models.TimeField(default="09:00:00")
    end_time = models.TimeField(default="17:30:00")
    color = models.CharField(max_length=30, default="#3b82f6")
    bg_color = models.CharField(max_length=50, default="rgba(59, 130, 246, 0.15)")
    is_night_shift = models.BooleanField(default=False)
    is_off_day = models.BooleanField(default=False)
    break_duration_hours = models.DecimalField(max_digits=4, decimal_places=2, default=0.50)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['code']

    def __str__(self):
        return f"{self.name} ({self.start_time.strftime('%H:%M') if self.start_time else ''} - {self.end_time.strftime('%H:%M') if self.end_time else ''})"


class ShiftRoster(models.Model):
    SHIFT_CHOICES = (
        ('MORNING', '☀️ Morning Shift (06:00 - 14:00)'),
        ('GENERAL', '🏢 General Shift (09:00 - 17:30)'),
        ('EVENING', '🌆 Evening Shift (14:00 - 22:00)'),
        ('NIGHT', '🌙 Night Shift (22:00 - 06:00)'),
        ('OFF', '🏖️ Weekly Off / Holiday'),
    )

    employee = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='shift_rosters')
    date = models.DateField()
    shift_type = models.CharField(max_length=50, default='GENERAL')
    shift_type_ref = models.ForeignKey(ShiftType, on_delete=models.SET_NULL, null=True, blank=True, related_name='roster_assignments')
    assigned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_rosters')
    notes = models.CharField(max_length=255, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('employee', 'date')
        ordering = ['date', 'employee__first_name']

    def __str__(self):
        return f"{self.employee.full_name} - {self.date}: {self.shift_type}"


