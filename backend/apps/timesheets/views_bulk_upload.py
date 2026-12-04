import csv
import io
from datetime import datetime, time
from decimal import Decimal
from django.db import transaction
from django.http import HttpResponse
from rest_framework import views, status, permissions
from rest_framework.response import Response

from .models import Timesheet, TimesheetEntry
from accounts.models import User
from projects.models import SOProject

class IsAdminOrDeptHeadOrSupervisor(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and (
            request.user.role in ['ADMIN', 'DEPT_HEAD'] or request.user.is_superuser
        )

class BulkUploadTemplateDownloadView(views.APIView):
    """
    Downloads pre-filled Bulk Timesheet Upload CSV template with active Employee codes & SO numbers.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="bulk_timesheet_upload_template.csv"'
        writer = csv.writer(response)

        writer.writerow([
            'Employee_Code', 'Date_YYYY_MM_DD', 'SO_Number',
            'Start_Time_HH_MM', 'End_Time_HH_MM', 'Remark'
        ])

        # Write 3 sample pre-filled guidance rows
        active_emps = User.objects.filter(is_active=True, role='EMPLOYEE')[:3]
        active_sos = SOProject.objects.filter(status='ACTIVE')[:3]
        today_str = datetime.today().strftime('%Y-%m-%d')

        for idx, emp in enumerate(active_emps):
            so = active_sos[idx % len(active_sos)] if active_sos.exists() else None
            writer.writerow([
                emp.employee_code,
                today_str,
                so.so_number if so else 'SO10001',
                '09:00',
                '17:30',
                'Standard shift operations and project execution'
            ])

        return response

class BulkTimesheetUploadView(views.APIView):
    """
    Upload and parse CSV / Excel spreadsheet to bulk create timesheets for multiple employees.
    """
    permission_classes = [IsAdminOrDeptHeadOrSupervisor]

    @transaction.atomic
    def post(self, request):
        file_obj = request.FILES.get('file')
        raw_csv_text = request.data.get('csv_text')

        if not file_obj and not raw_csv_text:
            return Response({'error': 'Please provide a CSV file or csv_text.'}, status=status.HTTP_400_BAD_REQUEST)

        if file_obj:
            decoded_file = file_obj.read().decode('utf-8-sig', errors='replace')
            reader = csv.DictReader(io.StringIO(decoded_file))
        else:
            reader = csv.DictReader(io.StringIO(raw_csv_text.strip()))

        # Preload lookups for performance
        users_by_code = {u.employee_code.upper(): u for u in User.objects.filter(is_active=True)}
        projects_by_so = {p.so_number.upper(): p for p in SOProject.objects.all()}

        created_count = 0
        errors = []
        row_num = 1

        for row in reader:
            row_num += 1
            emp_code = str(row.get('Employee_Code', '')).strip().upper()
            date_str = str(row.get('Date_YYYY_MM_DD', '')).strip()
            so_number = str(row.get('SO_Number', '')).strip().upper()
            start_str = str(row.get('Start_Time_HH_MM', '')).strip()
            end_str = str(row.get('End_Time_HH_MM', '')).strip()
            remark = str(row.get('Remark', '')).strip() or 'Bulk imported shift'

            if not emp_code or not date_str or not so_number or not start_str or not end_str:
                errors.append(f"Row {row_num}: Missing required field (Employee_Code, Date, SO_Number, Start_Time, or End_Time).")
                continue

            emp = users_by_code.get(emp_code)
            if not emp:
                errors.append(f"Row {row_num}: Unknown Employee Code '{emp_code}'.")
                continue

            # Scope check for Dept Head
            if request.user.role == 'DEPT_HEAD' and emp.department != request.user.department:
                errors.append(f"Row {row_num}: You are not authorized to upload timesheets for employee '{emp_code}' outside your department.")
                continue

            so = projects_by_so.get(so_number)
            if not so:
                errors.append(f"Row {row_num}: Unknown SO Number '{so_number}'.")
                continue

            try:
                ts_date = datetime.strptime(date_str, '%Y-%m-%d').date()
            except ValueError:
                errors.append(f"Row {row_num}: Invalid date format '{date_str}'. Expected YYYY-MM-DD.")
                continue

            try:
                start_t = datetime.strptime(start_str, '%H:%M').time()
                end_t = datetime.strptime(end_str, '%H:%M').time()
            except ValueError:
                errors.append(f"Row {row_num}: Invalid time format '{start_str}' or '{end_str}'. Expected HH:MM.")
                continue

            # Compute hours
            dt_start = datetime.combine(ts_date, start_t)
            dt_end = datetime.combine(ts_date, end_t)
            if dt_end <= dt_start:
                # Handle cross-midnight shifts
                dt_end = datetime.combine(ts_date, end_t) + datetime.resolution

            duration_hours = Decimal(str(round((dt_end - dt_start).total_seconds() / 3600.0, 2)))
            if duration_hours <= Decimal('0.00'):
                duration_hours = Decimal('8.00')

            # Create or update Timesheet header
            ts_header, _ = Timesheet.objects.get_or_create(
                employee=emp,
                date=ts_date,
                defaults={
                    'department': emp.department or request.user.department or so.department,
                    'status': 'APPROVED' if request.user.role in ['ADMIN', 'DEPT_HEAD'] else 'SUBMITTED'
                }
            )

            # Create Timesheet entry
            TimesheetEntry.objects.create(
                timesheet=ts_header,
                date=ts_date,
                start_time=start_t,
                end_time=end_t,
                so_project=so,
                total_hours=duration_hours,
                remark=remark
            )
            created_count += 1

        if created_count == 0 and errors:
            return Response({'error': 'Failed to import records.', 'errors': errors}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'success': True,
            'imported_count': created_count,
            'errors': errors,
            'message': f'Successfully imported {created_count} timesheet records.'
        }, status=status.HTTP_201_CREATED)
