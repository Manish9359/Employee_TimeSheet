import csv
from datetime import datetime, date
from decimal import Decimal
from django.db.models import Sum, Count, Q
from django.http import HttpResponse

from timesheets.models import Timesheet, TimesheetEntry, ApprovalHistory
from accounts.models import User
from departments.models import Department
from projects.models import SOProject

ALL_AVAILABLE_COLUMNS = [
    # Category: Employee
    {'key': 'employee_name', 'label': 'Employee Name', 'category': 'Employee', 'default': True},
    {'key': 'employee_code', 'label': 'Employee Code', 'category': 'Employee', 'default': True},
    {'key': 'employee_email', 'label': 'Email Address', 'category': 'Employee', 'default': False},
    {'key': 'department_name', 'label': 'Department', 'category': 'Employee', 'default': True},
    {'key': 'staff_type', 'label': 'Staff Schedule', 'category': 'Employee', 'default': False},
    {'key': 'role', 'label': 'System Role', 'category': 'Employee', 'default': False},
    {'key': 'monthly_ctc', 'label': 'Monthly CTC (₹)', 'category': 'Employee', 'default': False},
    {'key': 'hourly_rate', 'label': 'Hourly Cost Rate (₹/hr)', 'category': 'Financials', 'default': True},
    {'key': 'billing_rate', 'label': 'Client Billing Rate (₹/hr)', 'category': 'Financials', 'default': False},

    # Category: Timesheet & Date
    {'key': 'date', 'label': 'Work Date', 'category': 'Timesheet', 'default': True},
    {'key': 'day_of_week', 'label': 'Day of Week', 'category': 'Timesheet', 'default': False},
    {'key': 'start_time', 'label': 'Start Time', 'category': 'Timesheet', 'default': False},
    {'key': 'end_time', 'label': 'End Time', 'category': 'Timesheet', 'default': False},
    {'key': 'total_hours', 'label': 'Logged Hours', 'category': 'Timesheet', 'default': True},
    {'key': 'status', 'label': 'Timesheet Status', 'category': 'Timesheet', 'default': True},
    {'key': 'remark', 'label': 'Task / Remark', 'category': 'Timesheet', 'default': False},

    # Category: Project & Client
    {'key': 'so_number', 'label': 'SO Number', 'category': 'Project & Client', 'default': True},
    {'key': 'client_name', 'label': 'Client Name', 'category': 'Project & Client', 'default': True},
    {'key': 'project_name', 'label': 'Project Name', 'category': 'Project & Client', 'default': True},
    {'key': 'project_status', 'label': 'Project Status', 'category': 'Project & Client', 'default': False},
    {'key': 'budget_amount', 'label': 'Project Budget (₹)', 'category': 'Project & Client', 'default': False},

    # Category: Financial Computations
    {'key': 'total_cost', 'label': 'Incurred Cost (₹)', 'category': 'Financials', 'default': True},
    {'key': 'total_billable', 'label': 'Total Billable (₹)', 'category': 'Financials', 'default': True},
    {'key': 'margin', 'label': 'Profit Margin (₹)', 'category': 'Financials', 'default': False},
    {'key': 'margin_pct', 'label': 'Margin %', 'category': 'Financials', 'default': False},
]

def parse_date_val(val):
    if not val:
        return None
    if isinstance(val, date):
        return val
    try:
        return datetime.strptime(str(val), '%Y-%m-%d').date()
    except Exception:
        return None

def execute_custom_report(config, user):
    """
    Executes a custom report query based on dynamic columns, filters, and grouping.
    Returns {
        'columns': [...],
        'rows': [...],
        'summary': {...},
        'total_rows': count
    }
    """
    selected_cols = config.get('selected_columns') or [c['key'] for c in ALL_AVAILABLE_COLUMNS if c.get('default')]
    filters = config.get('filters', {})
    group_by = config.get('group_by', 'none')
    sort_by = config.get('sort_by', '-date')

    # Security scope
    entries_qs = TimesheetEntry.objects.all().select_related(
        'timesheet__employee',
        'timesheet__department',
        'so_project__department'
    )

    if user.role == 'EMPLOYEE':
        entries_qs = entries_qs.filter(timesheet__employee=user)
    elif user.role == 'DEPT_HEAD' and user.department:
        entries_qs = entries_qs.filter(timesheet__department=user.department)

    # Apply filters
    date_from = parse_date_val(filters.get('date_from'))
    date_to = parse_date_val(filters.get('date_to'))
    if date_from:
        entries_qs = entries_qs.filter(date__gte=date_from)
    if date_to:
        entries_qs = entries_qs.filter(date__lte=date_to)

    if filters.get('employee'):
        entries_qs = entries_qs.filter(timesheet__employee_id=filters['employee'])
    if filters.get('department'):
        entries_qs = entries_qs.filter(timesheet__department_id=filters['department'])
    if filters.get('so_project'):
        entries_qs = entries_qs.filter(so_project_id=filters['so_project'])
    if filters.get('status'):
        entries_qs = entries_qs.filter(timesheet__status=filters['status'])
    if filters.get('staff_type'):
        entries_qs = entries_qs.filter(timesheet__employee__staff_type=filters['staff_type'])
    if filters.get('min_hours'):
        entries_qs = entries_qs.filter(total_hours__gte=float(filters['min_hours']))

    # Raw row construction
    raw_rows = []
    grand_hours = 0.0
    grand_cost = 0.0
    grand_billable = 0.0

    for e in entries_qs.order_by('-date', 'start_time'):
        emp = e.timesheet.employee
        dept = e.timesheet.department
        proj = e.so_project
        h = float(e.total_hours)

        cost_rate = float(emp.hourly_rate or 0.0)
        bill_rate = float(emp.billing_rate or 0.0)
        c_val = h * cost_rate
        b_val = h * bill_rate
        m_val = b_val - c_val
        m_pct = round((m_val / b_val * 100), 1) if b_val > 0 else 0.0

        grand_hours += h
        grand_cost += c_val
        grand_billable += b_val

        row_dict = {
            'id': e.id,
            'employee_name': emp.full_name,
            'employee_code': emp.employee_code,
            'employee_email': emp.email,
            'department_name': dept.name if dept else (emp.department.name if emp.department else 'General'),
            'department_code': dept.code if dept else (emp.department.code if emp.department else '-'),
            'staff_type': emp.staff_type,
            'role': emp.role,
            'monthly_ctc': float(emp.monthly_ctc or 0.0),
            'hourly_rate': cost_rate,
            'billing_rate': bill_rate,
            'date': e.date.strftime('%Y-%m-%d'),
            'day_of_week': e.date.strftime('%A'),
            'start_time': e.start_time.strftime('%H:%M'),
            'end_time': e.end_time.strftime('%H:%M'),
            'total_hours': round(h, 2),
            'status': e.timesheet.status,
            'remark': e.remark or '',
            'so_number': proj.so_number if proj else '-',
            'client_name': proj.client_name if proj else '-',
            'project_name': proj.project_name if proj else '-',
            'project_status': proj.status if proj else '-',
            'budget_amount': float(proj.budget_amount or 0.0) if proj else 0.0,
            'total_cost': round(c_val, 2),
            'total_billable': round(b_val, 2),
            'margin': round(m_val, 2),
            'margin_pct': m_pct,
        }
        raw_rows.append(row_dict)

    # Handle Grouping Aggregation if specified
    final_rows = []
    if group_by in ['employee', 'department', 'so_project', 'date', 'month']:
        grouped_map = {}
        for r in raw_rows:
            if group_by == 'employee':
                grp_key = r['employee_name']
                grp_label = f"{r['employee_name']} ({r['employee_code']})"
            elif group_by == 'department':
                grp_key = r['department_name']
                grp_label = r['department_name']
            elif group_by == 'so_project':
                grp_key = r['so_number']
                grp_label = f"{r['so_number']} - {r['project_name']} ({r['client_name']})"
            elif group_by == 'date':
                grp_key = r['date']
                grp_label = r['date']
            elif group_by == 'month':
                grp_key = r['date'][:7] # YYYY-MM
                grp_label = r['date'][:7]
            else:
                grp_key = 'All'
                grp_label = 'All'

            if grp_key not in grouped_map:
                grouped_map[grp_key] = {
                    'group_key': grp_key,
                    'group_label': grp_label,
                    'count': 0,
                    'total_hours': 0.0,
                    'total_cost': 0.0,
                    'total_billable': 0.0,
                    'sample_row': r
                }
            grouped_map[grp_key]['count'] += 1
            grouped_map[grp_key]['total_hours'] += r['total_hours']
            grouped_map[grp_key]['total_cost'] += r['total_cost']
            grouped_map[grp_key]['total_billable'] += r['total_billable']

        for g in grouped_map.values():
            s_row = g['sample_row'].copy()
            s_row['total_hours'] = round(g['total_hours'], 2)
            s_row['total_cost'] = round(g['total_cost'], 2)
            s_row['total_billable'] = round(g['total_billable'], 2)
            s_row['margin'] = round(g['total_billable'] - g['total_cost'], 2)
            s_row['margin_pct'] = round((s_row['margin'] / g['total_billable'] * 100), 1) if g['total_billable'] > 0 else 0.0
            s_row['records_count'] = g['count']
            s_row['group_title'] = g['group_label']
            final_rows.append(s_row)
    else:
        final_rows = raw_rows

    # Build active columns schema
    active_columns = [col for col in ALL_AVAILABLE_COLUMNS if col['key'] in selected_cols]

    return {
        'columns': active_columns,
        'rows': final_rows,
        'summary': {
            'total_records': len(final_rows),
            'grand_total_hours': round(grand_hours, 2),
            'grand_total_cost': round(grand_cost, 2),
            'grand_total_billable': round(grand_billable, 2),
            'grand_margin': round(grand_billable - grand_cost, 2),
            'avg_hourly_cost': round(grand_cost / grand_hours, 2) if grand_hours > 0 else 0.0
        }
    }
