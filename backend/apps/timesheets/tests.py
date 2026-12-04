from django.test import TestCase
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.utils import timezone
from datetime import date, time

from departments.models import Department
from projects.models import SOProject, UserSOAssignment
from calendar_settings.models import SystemSettings, DateControl
from timesheets.models import Timesheet, TimesheetEntry
from timesheets.validators import (
    validate_time_overlap,
    validate_so_assignment,
    validate_submission_deadline
)

User = get_user_model()

class TimesheetBusinessRulesTestCase(TestCase):
    def setUp(self):
        # Setup department
        self.it_dept = Department.objects.create(name="IT Department", code="IT")
        
        # Setup users
        self.admin = User.objects.create_user(
            username='admin', email='admin@test.com', password='password',
            employee_code='ADM001', full_name='Admin User', role='ADMIN'
        )
        self.employee = User.objects.create_user(
            username='john', email='john@test.com', password='password',
            employee_code='EMP001', full_name='John Employee', role='EMPLOYEE',
            department=self.it_dept
        )

        # Setup SO project
        self.so_project = SOProject.objects.create(
            so_number='SO10001', client_name='ABC Corp', project_name='Dev',
            start_date=date(2026, 8, 1), end_date=date(2026, 8, 31),
            status='ACTIVE', created_by=self.admin
        )

        # Setup User-SO assignment
        self.assignment = UserSOAssignment.objects.create(
            user=self.employee, so_project=self.so_project,
            valid_from=date(2026, 8, 1), valid_until=date(2026, 8, 20),
            status='ACTIVE', assigned_by=self.admin
        )

        # Setup system settings (deadline 1 day offset, 12:00 PM)
        self.settings = SystemSettings.objects.create(
            id=1, deadline_offset_days=1, deadline_time=time(12, 0),
            working_days_mask="1,2,3,4,5", is_deadline_enabled=True
        )

    def test_time_overlap_prevention(self):
        # Set up a base timesheet and entry
        timesheet = Timesheet.objects.create(
            employee=self.employee, department=self.it_dept, date=date(2026, 8, 18), status='DRAFT'
        )
        TimesheetEntry.objects.create(
            timesheet=timesheet, date=timesheet.date,
            start_time=time(9, 0), end_time=time(11, 0),
            so_project=self.so_project, total_hours=2.0, remark='Task A'
        )

        # 1. Test overlapping start time
        with self.assertRaises(ValidationError):
            validate_time_overlap(self.employee, date(2026, 8, 18), time(10, 0), time(12, 0))

        # 2. Test overlapping end time
        with self.assertRaises(ValidationError):
            validate_time_overlap(self.employee, date(2026, 8, 18), time(8, 0), time(10, 0))

        # 3. Test exact touching range (should pass)
        self.assertTrue(
            validate_time_overlap(self.employee, date(2026, 8, 18), time(11, 0), time(13, 0))
        )

    def test_user_so_assignment_dates_validation(self):
        # 1. Test valid date assignment (August 15 lies inside valid_from=Aug 1, valid_until=Aug 20)
        self.assertTrue(
            validate_so_assignment(self.employee, self.so_project, date(2026, 8, 15))
        )

        # 2. Test invalid date assignment (August 22 lies outside valid_until=Aug 20)
        with self.assertRaises(ValidationError):
            validate_so_assignment(self.employee, self.so_project, date(2026, 8, 22))

        # 3. Test inactive project status
        self.so_project.status = 'INACTIVE'
        self.so_project.save()
        with self.assertRaises(ValidationError):
            validate_so_assignment(self.employee, self.so_project, date(2026, 8, 15))

    def test_submission_deadline_override(self):
        # Timesheet date is past the deadline (system setup says offset 1 day)
        # August 10 is long past the current date
        timesheet_date = date(2026, 8, 10)
        
        # 1. Attempting validation past deadline should fail
        with self.assertRaises(ValidationError):
            validate_submission_deadline(self.employee, timesheet_date)

        # 2. Add DateControl reopening for employee
        DateControl.objects.create(
            date=timesheet_date, employee=self.employee, is_reopened=True,
            reopened_by=self.admin, reason='Reopened for correction'
        )

        # Validation should now pass because of the date control override!
        self.assertTrue(
            validate_submission_deadline(self.employee, timesheet_date)
        )
