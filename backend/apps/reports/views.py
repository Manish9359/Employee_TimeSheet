import csv
from datetime import datetime, date
from django.db.models import Sum, Count, Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions, status

from timesheets.models import Timesheet, TimesheetEntry, ApprovalHistory
from accounts.models import User
from departments.models import Department
from projects.models import SOProject
from calendar_settings.models import SystemSettings, Holiday, DateControl
from audit.models import AuditLog

def parse_date(date_str, default=None):
    if not date_str:
        return default
    try:
        return datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return default

def get_report_scope(user, request):
    """
    Enforces reporting security.
    Returns (filtered_employee_qs, filtered_timesheet_qs, is_authorized)
    """
    if user.role == 'ADMIN' or user.is_superuser:
        return User.objects.all(), Timesheet.objects.all(), True
    elif user.role == 'DEPT_HEAD':
        # Can only view their own department
        dept = user.department
        if not dept:
            return User.objects.none(), Timesheet.objects.none(), False
        return User.objects.filter(department=dept), Timesheet.objects.filter(department=dept), True
    else:
        # Employee can only view themselves
        return User.objects.filter(id=user.id), Timesheet.objects.filter(employee=user), True

class EmployeeReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        emp_qs, ts_qs, authorized = get_report_scope(user, request)
        if not authorized:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)

        # Filters
        date_from = parse_date(request.query_params.get('date_from'))
        date_to = parse_date(request.query_params.get('date_to'))
        employee_id = request.query_params.get('employee')
        department_id = request.query_params.get('department')
        status_filter = request.query_params.get('status')
        so_id = request.query_params.get('so_project')

        # Filter entries
        entries = TimesheetEntry.objects.all()

        # Enforce scope
        if user.role == 'EMPLOYEE':
            entries = entries.filter(timesheet__employee=user)
        elif user.role == 'DEPT_HEAD':
            entries = entries.filter(timesheet__department=user.department)

        # Apply parameters
        if date_from:
            entries = entries.filter(date__gte=date_from)
        if date_to:
            entries = entries.filter(date__lte=date_to)
        if employee_id:
            entries = entries.filter(timesheet__employee_id=employee_id)
        if department_id:
            entries = entries.filter(timesheet__department_id=department_id)
        if status_filter:
            entries = entries.filter(timesheet__status=status_filter)
        if so_id:
            entries = entries.filter(so_project_id=so_id)

        entries = entries.select_related('timesheet__employee', 'timesheet__department', 'so_project').order_by('-date', 'start_time')

        # Check export parameter
        export = request.query_params.get('export')
        if export in ['csv', 'excel']:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="employee_timesheet_report.csv"'
            writer = csv.writer(response)
            writer.writerow([
                'Employee', 'Employee Code', 'Department', 'Date',
                'SO Number', 'Client', 'Project', 'Start Time', 'End Time',
                'Total Hours', 'Remark', 'Status'
            ])
            for e in entries:
                writer.writerow([
                    e.timesheet.employee.full_name,
                    e.timesheet.employee.employee_code,
                    e.timesheet.department.name if e.timesheet.department else '',
                    e.date.strftime('%Y-%m-%d'),
                    e.so_project.so_number,
                    e.so_project.client_name,
                    e.so_project.project_name,
                    e.start_time.strftime('%H:%M'),
                    e.end_time.strftime('%H:%M'),
                    float(e.total_hours),
                    e.remark,
                    e.timesheet.status
                ])
            return response

        # Format JSON response
        data = [{
            'employee_name': e.timesheet.employee.full_name,
            'employee_code': e.timesheet.employee.employee_code,
            'department_name': e.timesheet.department.name if e.timesheet.department else '',
            'date': e.date.strftime('%Y-%m-%d'),
            'so_number': e.so_project.so_number,
            'client_name': e.so_project.client_name,
            'project_name': e.so_project.project_name,
            'start_time': e.start_time.strftime('%H:%M'),
            'end_time': e.end_time.strftime('%H:%M'),
            'total_hours': float(e.total_hours),
            'remark': e.remark,
            'status': e.timesheet.status
        } for e in entries]

        return Response(data)

class EmployeeSummaryReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        emp_qs, ts_qs, authorized = get_report_scope(user, request)
        if not authorized:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)

        date_from = parse_date(request.query_params.get('date_from'))
        date_to = parse_date(request.query_params.get('date_to'))
        department_id = request.query_params.get('department')
        employee_id = request.query_params.get('employee')

        # Filter users list
        users = User.objects.filter(is_active=True)
        if user.role == 'EMPLOYEE':
            users = users.filter(id=user.id)
        elif user.role == 'DEPT_HEAD':
            users = users.filter(department=user.department)

        if department_id:
            users = users.filter(department_id=department_id)
        if employee_id:
            users = users.filter(id=employee_id)

        data = []
        for u in users:
            ts_filt = Timesheet.objects.filter(employee=u, status='APPROVED')
            if date_from:
                ts_filt = ts_filt.filter(date__gte=date_from)
            if date_to:
                ts_filt = ts_filt.filter(date__lte=date_to)

            working_days = ts_filt.count()
            total_hours = TimesheetEntry.objects.filter(timesheet__in=ts_filt).aggregate(total=Sum('total_hours'))['total'] or 0.00
            avg_hours = float(total_hours) / working_days if working_days > 0 else 0.00

            data.append({
                'employee_name': u.full_name,
                'employee_code': u.employee_code,
                'department_name': u.department.name if u.department else '',
                'working_days': working_days,
                'total_hours': float(total_hours),
                'avg_hours': round(avg_hours, 2)
            })

        export = request.query_params.get('export')
        if export in ['csv', 'excel']:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="employee_summary_report.csv"'
            writer = csv.writer(response)
            writer.writerow(['Employee', 'Department', 'Working Days', 'Total Hours', 'Average Hours'])
            for row in data:
                writer.writerow([row['employee_name'], row['department_name'], row['working_days'], row['total_hours'], row['avg_hours']])
            return response

        return Response(data)

class DepartmentSummaryReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role not in ['ADMIN', 'DEPT_HEAD'] and not user.is_superuser:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)

        date_from = parse_date(request.query_params.get('date_from'))
        date_to = parse_date(request.query_params.get('date_to'))
        department_id = request.query_params.get('department')
        employee_id = request.query_params.get('employee')
        so_id = request.query_params.get('so_project')
        status_filter = request.query_params.get('status')

        depts = Department.objects.all()
        if user.role == 'DEPT_HEAD':
            depts = depts.filter(id=user.department.id) if user.department else Department.objects.none()
        if department_id:
            depts = depts.filter(id=department_id)

        data = []
        for d in depts:
            emp_count = User.objects.filter(department=d, is_active=True).count()
            
            # Match by timesheet department or employee's department
            ts_filt = Timesheet.objects.filter(Q(department=d) | Q(employee__department=d)).distinct()
            if date_from:
                ts_filt = ts_filt.filter(date__gte=date_from)
            if date_to:
                ts_filt = ts_filt.filter(date__lte=date_to)
            if employee_id:
                ts_filt = ts_filt.filter(employee_id=employee_id)
            if status_filter:
                ts_filt = ts_filt.filter(status=status_filter)

            # Entries filter
            entries_qs = TimesheetEntry.objects.filter(timesheet__in=ts_filt)
            if so_id:
                entries_qs = entries_qs.filter(so_project_id=so_id)

            approved_entries = entries_qs.filter(timesheet__status='APPROVED').select_related('timesheet__employee')
            pending_entries = entries_qs.filter(timesheet__status='SUBMITTED')
            rejected_entries = entries_qs.filter(timesheet__status='REJECTED')

            approved_hours = approved_entries.aggregate(total=Sum('total_hours'))['total'] or 0.00
            pending_hours = pending_entries.aggregate(total=Sum('total_hours'))['total'] or 0.00
            rejected_hours = rejected_entries.aggregate(total=Sum('total_hours'))['total'] or 0.00
            total_hours = float(approved_hours) + float(pending_hours) + float(rejected_hours)

            # Financial metrics for approved hours
            dept_cost = 0.0
            dept_billable = 0.0
            for e in approved_entries:
                h = float(e.total_hours)
                emp = e.timesheet.employee
                cost_rate = float(emp.hourly_rate or 0.0)
                bill_rate = float(emp.billing_rate or 0.0)
                dept_cost += h * cost_rate
                dept_billable += h * bill_rate

            data.append({
                'department_id': d.id,
                'department_name': d.name,
                'department_code': d.code or '',
                'employees': emp_count,
                'total_hours': round(total_hours, 2),
                'approved': round(float(approved_hours), 2),
                'pending': round(float(pending_hours), 2),
                'rejected': round(float(rejected_hours), 2),
                'total_cost': round(dept_cost, 2),
                'total_billable': round(dept_billable, 2),
                'margin': round(dept_billable - dept_cost, 2),
            })

        export = request.query_params.get('export')
        if export in ['csv', 'excel']:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="department_summary_report.csv"'
            writer = csv.writer(response)
            writer.writerow(['Department', 'Code', 'Employees', 'Total Hours', 'Approved Hours', 'Pending Hours', 'Rejected Hours', 'Total Cost (INR)', 'Total Billable (INR)', 'Margin (INR)'])
            for row in data:
                writer.writerow([row['department_name'], row['department_code'], row['employees'], row['total_hours'], row['approved'], row['pending'], row['rejected'], row['total_cost'], row['total_billable'], row['margin']])
            return response

        return Response(data)

class SOClientReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        date_from = parse_date(request.query_params.get('date_from'))
        date_to = parse_date(request.query_params.get('date_to'))
        so_id = request.query_params.get('so_project')

        projects = SOProject.objects.all()
        if so_id:
            projects = projects.filter(id=so_id)

        # Restrict scope for dept head
        if user.role == 'DEPT_HEAD' and user.department:
            projects = projects.filter(department=user.department)

        data = []
        for p in projects:
            entries = TimesheetEntry.objects.filter(so_project=p, timesheet__status='APPROVED')
            if date_from:
                entries = entries.filter(date__gte=date_from)
            if date_to:
                entries = entries.filter(date__lte=date_to)

            if user.role == 'EMPLOYEE':
                entries = entries.filter(timesheet__employee=user)

            emp_count = entries.values('timesheet__employee').distinct().count()
            total_hours = entries.aggregate(total=Sum('total_hours'))['total'] or 0.00

            data.append({
                'so_number': p.so_number,
                'client_name': p.client_name,
                'project_name': p.project_name,
                'employees': emp_count,
                'total_hours': float(total_hours)
            })

        export = request.query_params.get('export')
        if export in ['csv', 'excel']:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="so_client_report.csv"'
            writer = csv.writer(response)
            writer.writerow(['SO Number', 'Client', 'Employees', 'Total Hours'])
            for row in data:
                writer.writerow([row['so_number'], row['client_name'], row['employees'], row['total_hours']])
            return response

        return Response(data)

class ReopenedReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role not in ['ADMIN', 'DEPT_HEAD'] and not user.is_superuser:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)

        date_from = parse_date(request.query_params.get('date_from'))
        date_to = parse_date(request.query_params.get('date_to'))

        histories = ApprovalHistory.objects.filter(action='REOPEN').select_related('timesheet__employee', 'performed_by')
        
        # Scope filters
        if user.role == 'DEPT_HEAD' and user.department:
            histories = histories.filter(timesheet__department=user.department)

        if date_from:
            histories = histories.filter(timesheet__date__gte=date_from)
        if date_to:
            histories = histories.filter(timesheet__date__lte=date_to)

        data = []
        for h in histories:
            data.append({
                'employee_name': h.timesheet.employee.full_name if h.timesheet and h.timesheet.employee else 'Unknown',
                'date': h.timesheet.date.strftime('%Y-%m-%d') if h.timesheet else '',
                'previous_status': h.previous_status,
                'reopened_by': h.performed_by.full_name if h.performed_by else 'System',
                'reopened_at': h.created_at.strftime('%d-%b-%Y %H:%M'),
                'reason': h.comments,
                'current_status': h.timesheet.status if h.timesheet else ''
            })

        export = request.query_params.get('export')
        if export in ['csv', 'excel']:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="reopened_timesheets_report.csv"'
            writer = csv.writer(response)
            writer.writerow(['Employee', 'Date', 'Previous Status', 'Reopened By', 'Reopened Date', 'Reason', 'Current Status'])
            for row in data:
                writer.writerow([row['employee_name'], row['date'], row['previous_status'], row['reopened_by'], row['reopened_at'], row['reason'], row['current_status']])
            return response

        return Response(data)

class RejectionsReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        date_from = parse_date(request.query_params.get('date_from'))
        date_to = parse_date(request.query_params.get('date_to'))

        histories = ApprovalHistory.objects.filter(action='REJECT').select_related('timesheet__employee', 'performed_by')

        if user.role == 'EMPLOYEE':
            histories = histories.filter(timesheet__employee=user)
        elif user.role == 'DEPT_HEAD' and user.department:
            histories = histories.filter(timesheet__department=user.department)

        if date_from:
            histories = histories.filter(timesheet__date__gte=date_from)
        if date_to:
            histories = histories.filter(timesheet__date__lte=date_to)

        data = []
        for h in histories:
            # Safely get associated SO Numbers for the day
            so_list = [str(x) for x in h.timesheet.entries.values_list('so_project__so_number', flat=True).distinct() if x] if h.timesheet else []
            so_numbers = ", ".join(so_list)
            
            data.append({
                'employee_name': h.timesheet.employee.full_name if h.timesheet and h.timesheet.employee else 'Unknown',
                'date': h.timesheet.date.strftime('%Y-%m-%d') if h.timesheet else '',
                'so_number': so_numbers,
                'rejection_reason': h.comments,
                'rejected_by': h.performed_by.full_name if h.performed_by else 'System',
                'rejected_date': h.created_at.strftime('%d-%b-%Y %H:%M'),
                'final_status': h.timesheet.status if h.timesheet else ''
            })

        export = request.query_params.get('export')
        if export in ['csv', 'excel']:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="rejection_report.csv"'
            writer = csv.writer(response)
            writer.writerow(['Employee', 'Date', 'SO Number', 'Rejection Reason', 'Rejected By', 'Rejected Date', 'Final Status'])
            for row in data:
                writer.writerow([row['employee_name'], row['date'], row['so_number'], row['rejection_reason'], row['rejected_by'], row['rejected_date'], row['final_status']])
            return response

        return Response(data)

class AdminModificationsReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role != 'ADMIN' and not user.is_superuser:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)

        date_from = parse_date(request.query_params.get('date_from'))
        date_to = parse_date(request.query_params.get('date_to'))

        logs = AuditLog.objects.filter(action='ADMIN_CORRECTION').select_related('user').order_by('-created_at')

        if date_from:
            logs = logs.filter(created_at__date__gte=date_from)
        if date_to:
            logs = logs.filter(created_at__date__lte=date_to)

        data = []
        for l in logs:
            data.append({
                'admin_name': l.user.full_name if l.user else 'System',
                'record_id': l.record_id,
                'old_value': l.previous_data,
                'new_value': l.new_data,
                'reason': l.reason,
                'timestamp': l.created_at.strftime('%d-%b-%Y %H:%M')
            })

        export = request.query_params.get('export')
        if export in ['csv', 'excel']:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="admin_modifications_report.csv"'
            writer = csv.writer(response)
            writer.writerow(['Admin', 'Timesheet ID', 'Reason', 'Timestamp'])
            for row in data:
                writer.writerow([row['admin_name'], row['record_id'], row['reason'], row['timestamp']])
            return response

        return Response(data)

class MissingTimesheetReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role not in ['ADMIN', 'DEPT_HEAD'] and not user.is_superuser:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)

        date_from_str = request.query_params.get('date_from')
        date_to_str = request.query_params.get('date_to')

        if not date_from_str or not date_to_str:
            return Response(
                {"error": "Both date_from and date_to parameters are required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        date_from = parse_date(date_from_str)
        date_to = parse_date(date_to_str)

        # Enforce scope
        employees = User.objects.filter(role='EMPLOYEE', is_active=True)
        if user.role == 'DEPT_HEAD' and user.department:
            employees = employees.filter(department=user.department)

        # Load system settings and holidays
        settings = SystemSettings.objects.first()
        holidays = set(Holiday.objects.filter(date__range=(date_from, date_to), is_active=True).values_list('date', flat=True))

        data = []
        for emp in employees:
            # Determine working days mask for this employee's staff schedule
            # 1: Mon, 2: Tue, 3: Wed, 4: Thu, 5: Fri, 6: Sat, 7: Sun
            if emp.staff_type == 'FACTORY':
                emp_working_days = [1, 2, 3, 4, 5, 6]  # Factory staff works Saturday, Sunday is only off
            else:
                emp_working_days = [1, 2, 3, 4, 5]     # Office staff has Saturday and Sunday off

            expected_dates = []
            curr = date_from
            while curr <= date_to:
                weekday = curr.isoweekday()
                if weekday in emp_working_days and curr not in holidays:
                    expected_dates.append(curr)
                curr += timezone.timedelta(days=1)

            expected_days_count = len(expected_dates)

            # Counts submitted or approved timesheets in range
            submitted_days_count = Timesheet.objects.filter(
                employee=emp,
                date__range=(date_from, date_to),
                status__in=['SUBMITTED', 'APPROVED']
            ).count()

            missing_days = expected_days_count - submitted_days_count
            if missing_days < 0:
                missing_days = 0

            data.append({
                'employee_id': emp.id,
                'employee_name': emp.full_name,
                'employee_code': emp.employee_code,
                'department_name': emp.department.name if emp.department else '',
                'staff_type': emp.staff_type,
                'staff_type_label': 'Office Staff (Sat & Sun Off)' if emp.staff_type == 'OFFICE' else 'Factory Staff (Sun Off Only)',
                'expected_days': expected_days_count,
                'submitted_days': submitted_days_count,
                'missing_days': missing_days
            })

        export = request.query_params.get('export')
        if export in ['csv', 'excel']:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="missing_timesheets_report.csv"'
            writer = csv.writer(response)
            writer.writerow(['Employee', 'Department', 'Staff Type', 'Expected Days', 'Submitted Days', 'Missing Days'])
            for row in data:
                writer.writerow([row['employee_name'], row['department_name'], row['staff_type_label'], row['expected_days'], row['submitted_days'], row['missing_days']])
            return response

        return Response(data)

class ProjectCostingReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role not in ['ADMIN', 'DEPT_HEAD'] and not user.is_superuser:
            return Response({"error": "Unauthorized. Project financial costing is restricted to Administrators and Department Heads."}, status=status.HTTP_403_FORBIDDEN)

        date_from = parse_date(request.query_params.get('date_from'))
        date_to = parse_date(request.query_params.get('date_to'))
        so_id = request.query_params.get('so_project')
        department_id = request.query_params.get('department')

        projects_qs = SOProject.objects.all().select_related('department')
        if user.role == 'DEPT_HEAD' and user.department:
            projects_qs = projects_qs.filter(department=user.department)
        if department_id:
            projects_qs = projects_qs.filter(department_id=department_id)
        if so_id:
            projects_qs = projects_qs.filter(id=so_id)

        projects_data = []
        grand_total_hours = 0.0
        grand_total_cost = 0.0
        grand_total_billable = 0.0
        grand_total_budget = 0.0

        for p in projects_qs:
            entries = TimesheetEntry.objects.filter(so_project=p, timesheet__status='APPROVED').select_related(
                'timesheet__employee', 'timesheet__department'
            )
            if date_from:
                entries = entries.filter(date__gte=date_from)
            if date_to:
                entries = entries.filter(date__lte=date_to)

            p_hours = 0.0
            p_cost = 0.0
            p_billable = 0.0

            emp_breakdown_map = {}
            dept_breakdown_map = {}

            for e in entries:
                h = float(e.total_hours)
                emp = e.timesheet.employee
                cost_rate = float(emp.hourly_rate) if emp.hourly_rate else 0.0
                bill_rate = float(emp.billing_rate) if emp.billing_rate else 0.0

                entry_cost = h * cost_rate
                entry_billable = h * bill_rate

                p_hours += h
                p_cost += entry_cost
                p_billable += entry_billable

                # Emp breakdown
                if emp.id not in emp_breakdown_map:
                    emp_breakdown_map[emp.id] = {
                        'employee_id': emp.id,
                        'employee_name': emp.full_name,
                        'employee_code': emp.employee_code,
                        'department_name': emp.department.name if emp.department else 'N/A',
                        'hourly_rate': cost_rate,
                        'billing_rate': bill_rate,
                        'total_hours': 0.0,
                        'total_cost': 0.0,
                        'total_billable': 0.0
                    }
                emp_breakdown_map[emp.id]['total_hours'] += h
                emp_breakdown_map[emp.id]['total_cost'] += entry_cost
                emp_breakdown_map[emp.id]['total_billable'] += entry_billable

                # Dept breakdown
                dept_name = e.timesheet.department.name if e.timesheet.department else 'General'
                if dept_name not in dept_breakdown_map:
                    dept_breakdown_map[dept_name] = {'department_name': dept_name, 'total_hours': 0.0, 'total_cost': 0.0}
                dept_breakdown_map[dept_name]['total_hours'] += h
                dept_breakdown_map[dept_name]['total_cost'] += entry_cost

            budget_amt = float(p.budget_amount) if p.budget_amount else 0.0
            budget_hrs = float(p.budget_hours) if p.budget_hours else 0.0
            budget_cost_pct = round((p_cost / budget_amt) * 100, 1) if budget_amt > 0 else 0.0
            budget_hours_pct = round((p_hours / budget_hrs) * 100, 1) if budget_hrs > 0 else 0.0
            avg_hourly_cost = round(p_cost / p_hours, 2) if p_hours > 0 else 0.0
            margin = p_billable - p_cost

            # Format employee breakdown list
            emp_list = list(emp_breakdown_map.values())
            for item in emp_list:
                item['total_hours'] = round(item['total_hours'], 2)
                item['total_cost'] = round(item['total_cost'], 2)
                item['total_billable'] = round(item['total_billable'], 2)

            dept_list = list(dept_breakdown_map.values())
            for item in dept_list:
                item['total_hours'] = round(item['total_hours'], 2)
                item['total_cost'] = round(item['total_cost'], 2)

            projects_data.append({
                'id': p.id,
                'so_number': p.so_number,
                'client_name': p.client_name,
                'project_name': p.project_name,
                'department_name': p.department.name if p.department else '',
                'status': p.status,
                'start_date': p.start_date.strftime('%Y-%m-%d'),
                'end_date': p.end_date.strftime('%Y-%m-%d'),
                'budget_amount': budget_amt,
                'budget_hours': budget_hrs,
                'total_hours': round(p_hours, 2),
                'total_cost': round(p_cost, 2),
                'total_billable': round(p_billable, 2),
                'margin': round(margin, 2),
                'avg_hourly_cost': avg_hourly_cost,
                'budget_cost_consumed_pct': budget_cost_pct,
                'budget_hours_consumed_pct': budget_hours_pct,
                'employees_count': len(emp_list),
                'employee_breakdown': emp_list,
                'department_breakdown': dept_list
            })

            grand_total_hours += p_hours
            grand_total_cost += p_cost
            grand_total_billable += p_billable
            grand_total_budget += budget_amt

        # CSV / Excel export
        export = request.query_params.get('export')
        if export in ['csv', 'excel']:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="project_costing_financial_report.csv"'
            writer = csv.writer(response)
            writer.writerow([
                'SO Number', 'Client Name', 'Project Name', 'Department',
                'Employee Name', 'Employee Code', 'Hourly Rate (INR)',
                'Hours Logged', 'Total Cost (INR)', 'Billing Rate (INR)',
                'Total Billable (INR)', 'Project Budget (INR)', 'Budget Consumed %'
            ])
            for p in projects_data:
                if not p['employee_breakdown']:
                    writer.writerow([
                        p['so_number'], p['client_name'], p['project_name'], p['department_name'],
                        'No approved hours', '', '0.00', '0.00', '0.00', '0.00', '0.00',
                        p['budget_amount'], f"{p['budget_cost_consumed_pct']}%"
                    ])
                else:
                    for emp in p['employee_breakdown']:
                        writer.writerow([
                            p['so_number'], p['client_name'], p['project_name'], p['department_name'],
                            emp['employee_name'], emp['employee_code'], f"{emp['hourly_rate']:.2f}",
                            f"{emp['total_hours']:.2f}", f"{emp['total_cost']:.2f}",
                            f"{emp['billing_rate']:.2f}", f"{emp['total_billable']:.2f}",
                            f"{p['budget_amount']:.2f}", f"{p['budget_cost_consumed_pct']}%"
                        ])
            return response

        overall_avg_rate = round(grand_total_cost / grand_total_hours, 2) if grand_total_hours > 0 else 0.0
        overall_budget_pct = round((grand_total_cost / grand_total_budget) * 100, 1) if grand_total_budget > 0 else 0.0

        return Response({
            'summary': {
                'total_projects': len(projects_data),
                'grand_total_hours': round(grand_total_hours, 2),
                'grand_total_cost': round(grand_total_cost, 2),
                'grand_total_billable': round(grand_total_billable, 2),
                'grand_total_margin': round(grand_total_billable - grand_total_cost, 2),
                'grand_total_budget': round(grand_total_budget, 2),
                'average_hourly_rate': overall_avg_rate,
                'overall_budget_consumed_pct': overall_budget_pct
            },
            'projects': projects_data
        })
