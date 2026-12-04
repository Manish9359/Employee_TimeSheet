from datetime import datetime, date, time
from django.core.exceptions import ValidationError
from django.utils import timezone
from projects.models import UserSOAssignment
from calendar_settings.models import SystemSettings, DateControl

def is_date_reopened(employee, timesheet_date):
    """
    Checks if the admin has reopened the given date for this employee, their department, or globally.
    """
    # Check if there is an active date reopening
    reopenings = DateControl.objects.filter(date=timesheet_date, is_reopened=True)
    for r in reopenings:
        # Check global reopening
        if r.employee_id is None and r.department_id is None:
            return True
        # Check department reopening
        if r.department_id and employee.department_id == r.department_id:
            return True
        # Check individual employee reopening
        if r.employee_id and r.employee_id == employee.id:
            return True
    return False

def validate_submission_deadline(employee, timesheet_date):
    """
    Validates if the user is allowed to submit or edit a timesheet for a given date.
    Returns True if allowed, otherwise raises ValidationError.
    """
    # Admin can always perform changes, this validator is for Employee/DeptHead actions
    if employee.role == 'ADMIN':
        return True

    # Disallow future dates (back‑dated entries allowed, future dates blocked)
    today = timezone.now().date()
    if timesheet_date > today:
        raise ValidationError(f"Future dates are not allowed. Selected date {timesheet_date} is beyond today.")

    settings = SystemSettings.objects.first()
    if not settings or not settings.is_deadline_enabled:
        return True

    # Calculate deadline datetime
    from django.utils.timezone import make_aware
    
    # Due date = timesheet_date + offset
    due_date = timesheet_date + timezone.timedelta(days=settings.deadline_offset_days)
    due_datetime_naive = datetime.combine(due_date, settings.deadline_time)
    
    # Get current timezone
    tz = timezone.get_current_timezone()
    due_datetime = make_aware(due_datetime_naive, tz)

    # Check if past deadline
    if timezone.now() > due_datetime:
        # Check if Admin has reopened this date
        if is_date_reopened(employee, timesheet_date):
            return True
        raise ValidationError(
            f"Submission deadline for {timesheet_date} was {due_datetime.strftime('%d-%b-%Y %I:%M %p')}. "
            "The submission period has closed. Please contact your system Administrator to reopen the date."
        )
    return True

def validate_so_assignment(employee, so_project, timesheet_date):
    """
    Validates that the selected SO project is active and assigned to the employee for the given date.
    """
    # Check if project itself is active
    if so_project.status != 'ACTIVE':
        raise ValidationError(f"Project/SO Number {so_project.so_number} is not active.")

    # Check if project is within start and end dates
    if not (so_project.start_date <= timesheet_date <= so_project.end_date):
        raise ValidationError(
            f"Project/SO Number {so_project.so_number} is only valid from {so_project.start_date} to {so_project.end_date}."
        )

    # Check user assignment
    try:
        assignment = UserSOAssignment.objects.get(
            user=employee,
            so_project=so_project,
            status='ACTIVE'
        )
    except UserSOAssignment.DoesNotExist:
        raise ValidationError(
            f"Project/SO Number {so_project.so_number} is not assigned to you. Please contact your administrator."
        )

    # Check assignment validity dates
    if not (assignment.valid_from <= timesheet_date <= assignment.valid_until):
        raise ValidationError(
            f"Your assignment to {so_project.so_number} is only valid from "
            f"{assignment.valid_from.strftime('%d-%b-%Y')} to {assignment.valid_until.strftime('%d-%b-%Y')}."
        )
    return True

def validate_time_overlap(employee, timesheet_date, start_time, end_time, exclude_entry_id=None):
    """
    Validates that the given time range does not overlap with any existing timesheet entries for the user on that date.
    """
    if start_time >= end_time:
        raise ValidationError("End time must be after start time.")

    from timesheets.models import TimesheetEntry
    
    # Query entries for the employee on the same date
    existing_entries = TimesheetEntry.objects.filter(
        timesheet__employee=employee,
        date=timesheet_date
    )
    
    if exclude_entry_id:
        existing_entries = existing_entries.exclude(id=exclude_entry_id)

    # Check for overlaps using standard interval overlap formula:
    # A overlap exists if: (existing_start < new_end) AND (existing_end > new_start)
    for entry in existing_entries:
        if (entry.start_time < end_time) and (entry.end_time > start_time):
            raise ValidationError(
                f"Time overlap detected. This entry conflicts with an existing entry: "
                f"{entry.start_time.strftime('%H:%M')} - {entry.end_time.strftime('%H:%M')} "
                f"for project {entry.so_project.so_number}."
            )
    return True
