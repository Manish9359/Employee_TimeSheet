import csv
from datetime import datetime, date
from decimal import Decimal
from django.db import transaction
from django.db.models import Sum, Count, Q
from django.http import HttpResponse
from rest_framework import views, status, permissions
from rest_framework.response import Response

from .models import Timesheet, TimesheetEntry, PayrollPeriod, PayrollEntry
from accounts.models import User
from accounts.formula_engine import calculate_user_rates

class IsAdminOrDeptHead(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and (
            request.user.role in ['ADMIN', 'DEPT_HEAD'] or request.user.is_superuser
        )

def parse_date(date_str, default=None):
    if not date_str:
        return default
    try:
        return datetime.strptime(str(date_str), '%Y-%m-%d').date()
    except Exception:
        return default

class PayrollPeriodListCreateView(views.APIView):
    permission_classes = [IsAdminOrDeptHead]

    def get(self, request):
        periods = PayrollPeriod.objects.all().select_related('generated_by')
        data = [{
            'id': p.id,
            'name': p.name,
            'start_date': p.start_date.strftime('%Y-%m-%d'),
            'end_date': p.end_date.strftime('%Y-%m-%d'),
            'status': p.status,
            'total_employees': p.total_employees,
            'total_regular_hours': float(p.total_regular_hours),
            'total_ot_hours': float(p.total_ot_hours),
            'total_dt_hours': float(p.total_dt_hours),
            'total_gross_pay': float(p.total_gross_pay),
            'total_deductions': float(p.total_deductions),
            'total_net_payout': float(p.total_net_payout),
            'generated_by_name': p.generated_by.full_name if p.generated_by else 'System',
            'created_at': p.created_at.strftime('%d-%b-%Y %H:%M')
        } for p in periods]
        return Response(data)

    @transaction.atomic
    def post(self, request):
        data = request.data
        start_date = parse_date(data.get('start_date'))
        end_date = parse_date(data.get('end_date'))
        department_id = data.get('department')
        name = data.get('name') or f"Payroll Run ({start_date.strftime('%b %Y') if start_date else 'Monthly'})"

        if not start_date or not end_date:
            return Response({'error': 'Start date and End date are required.'}, status=status.HTTP_400_BAD_REQUEST)

        # Employees query
        employees = User.objects.filter(is_active=True, role__in=['EMPLOYEE', 'DEPT_HEAD'])
        if request.user.role == 'DEPT_HEAD' and request.user.department:
            employees = employees.filter(department=request.user.department)
        if department_id:
            employees = employees.filter(department_id=department_id)

        period = PayrollPeriod.objects.create(
            name=name,
            start_date=start_date,
            end_date=end_date,
            status='DRAFT',
            generated_by=request.user
        )

        grand_reg_hours = Decimal('0.00')
        grand_ot_hours = Decimal('0.00')
        grand_dt_hours = Decimal('0.00')
        grand_gross = Decimal('0.00')
        grand_deductions = Decimal('0.00')
        grand_net = Decimal('0.00')
        emp_count = 0

        for emp in employees:
            # Fetch approved timesheets in date range
            approved_ts = Timesheet.objects.filter(
                employee=emp,
                date__range=(start_date, end_date),
                status='APPROVED'
            )
            working_days = approved_ts.count()

            emp_reg_hours = Decimal('0.00')
            emp_ot_hours = Decimal('0.00')
            emp_dt_hours = Decimal('0.00')

            for ts in approved_ts:
                day_hours = ts.entries.aggregate(tot=Sum('total_hours'))['tot'] or Decimal('0.00')
                day_hours = Decimal(str(day_hours))

                # Standard statutory overtime split:
                # Up to 8 hours -> Regular
                # 8 to 12 hours -> Standard OT (1.5x)
                # Beyond 12 hours -> Double-Time (2.0x)
                if day_hours <= Decimal('8.00'):
                    emp_reg_hours += day_hours
                elif day_hours <= Decimal('12.00'):
                    emp_reg_hours += Decimal('8.00')
                    emp_ot_hours += (day_hours - Decimal('8.00'))
                else:
                    emp_reg_hours += Decimal('8.00')
                    emp_ot_hours += Decimal('4.00')
                    emp_dt_hours += (day_hours - Decimal('12.00'))

            tot_hours = emp_reg_hours + emp_ot_hours + emp_dt_hours

            # Calculate hourly cost and rates
            if emp.applied_formula:
                calc_cost_rate, _ = calculate_user_rates(emp, emp.applied_formula)
                hourly_rate = Decimal(str(calc_cost_rate or emp.hourly_rate or '0.00'))
            else:
                hourly_rate = Decimal(str(emp.hourly_rate or '0.00'))
            ot_rate = hourly_rate * Decimal('1.50')
            dt_rate = hourly_rate * Decimal('2.00')

            base_pay = emp_reg_hours * hourly_rate
            ot_pay = emp_ot_hours * ot_rate
            dt_pay = emp_dt_hours * dt_rate
            allowances = Decimal('0.00')

            gross_pay = base_pay + ot_pay + dt_pay + allowances
            # Standard statutory deductions (12% Provident Fund / Tax)
            deductions = round(gross_pay * Decimal('0.10'), 2)
            net_pay = gross_pay - deductions

            PayrollEntry.objects.create(
                payroll_period=period,
                employee=emp,
                working_days_count=working_days,
                regular_hours=round(emp_reg_hours, 2),
                ot_hours=round(emp_ot_hours, 2),
                dt_hours=round(emp_dt_hours, 2),
                total_hours=round(tot_hours, 2),
                hourly_rate=hourly_rate,
                ot_rate=ot_rate,
                dt_rate=dt_rate,
                base_pay=round(base_pay, 2),
                ot_pay=round(ot_pay, 2),
                dt_pay=round(dt_pay, 2),
                allowances=round(allowances, 2),
                gross_pay=round(gross_pay, 2),
                deductions=round(deductions, 2),
                net_pay=round(net_pay, 2),
                applied_formula_name=emp.applied_formula.name if emp.applied_formula else 'Standard Rate'
            )

            grand_reg_hours += emp_reg_hours
            grand_ot_hours += emp_ot_hours
            grand_dt_hours += emp_dt_hours
            grand_gross += gross_pay
            grand_deductions += deductions
            grand_net += net_pay
            emp_count += 1

        period.total_employees = emp_count
        period.total_regular_hours = round(grand_reg_hours, 2)
        period.total_ot_hours = round(grand_ot_hours, 2)
        period.total_dt_hours = round(grand_dt_hours, 2)
        period.total_gross_pay = round(grand_gross, 2)
        period.total_deductions = round(grand_deductions, 2)
        period.total_net_payout = round(grand_net, 2)
        period.save()

        return Response({
            'message': f'Successfully calculated monthly payroll register for {emp_count} employees.',
            'payroll_id': period.id,
            'total_net_payout': float(period.total_net_payout),
            'total_employees': emp_count
        }, status=status.HTTP_201_CREATED)

class PayrollPeriodDetailView(views.APIView):
    permission_classes = [IsAdminOrDeptHead]

    def get(self, request, pk):
        try:
            period = PayrollPeriod.objects.get(pk=pk)
        except PayrollPeriod.DoesNotExist:
            return Response({'error': 'Payroll period not found'}, status=status.HTTP_404_NOT_FOUND)

        entries = period.entries.all().select_related('employee__department')
        if request.user.role == 'DEPT_HEAD' and request.user.department:
            entries = entries.filter(employee__department=request.user.department)

        entries_data = [{
            'id': e.id,
            'employee_id': e.employee.id,
            'employee_name': e.employee.full_name,
            'employee_code': e.employee.employee_code,
            'department_name': e.employee.department.name if e.employee.department else 'General',
            'staff_type': e.employee.staff_type,
            'working_days': e.working_days_count,
            'regular_hours': float(e.regular_hours),
            'ot_hours': float(e.ot_hours),
            'dt_hours': float(e.dt_hours),
            'total_hours': float(e.total_hours),
            'hourly_rate': float(e.hourly_rate),
            'ot_rate': float(e.ot_rate),
            'dt_rate': float(e.dt_rate),
            'base_pay': float(e.base_pay),
            'ot_pay': float(e.ot_pay),
            'dt_pay': float(e.dt_pay),
            'allowances': float(e.allowances),
            'gross_pay': float(e.gross_pay),
            'deductions': float(e.deductions),
            'net_pay': float(e.net_pay),
            'applied_formula_name': e.applied_formula_name or 'Standard'
        } for e in entries]

        return Response({
            'period': {
                'id': period.id,
                'name': period.name,
                'start_date': period.start_date.strftime('%Y-%m-%d'),
                'end_date': period.end_date.strftime('%Y-%m-%d'),
                'status': period.status,
                'total_employees': period.total_employees,
                'total_regular_hours': float(period.total_regular_hours),
                'total_ot_hours': float(period.total_ot_hours),
                'total_dt_hours': float(period.total_dt_hours),
                'total_gross_pay': float(period.total_gross_pay),
                'total_deductions': float(period.total_deductions),
                'total_net_payout': float(period.total_net_payout),
            },
            'entries': entries_data
        })

    def delete(self, request, pk):
        try:
            period = PayrollPeriod.objects.get(pk=pk)
        except PayrollPeriod.DoesNotExist:
            return Response({'error': 'Payroll period not found'}, status=status.HTTP_404_NOT_FOUND)
        period.delete()
        return Response({'message': 'Payroll period deleted successfully.'}, status=status.HTTP_204_NO_CONTENT)

class PayrollExportDisbursalView(views.APIView):
    permission_classes = [IsAdminOrDeptHead]

    def get(self, request, pk):
        try:
            period = PayrollPeriod.objects.get(pk=pk)
        except PayrollPeriod.DoesNotExist:
            return Response({'error': 'Payroll period not found'}, status=status.HTTP_404_NOT_FOUND)

        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="salary_disbursal_register_{period.start_date}.csv"'
        writer = csv.writer(response)

        writer.writerow([
            'Employee Code', 'Employee Name', 'Department', 'Staff Type',
            'Working Days', 'Regular Hours', 'OT Hours (1.5x)', 'DT Hours (2.0x)', 'Total Hours',
            'Hourly Cost Rate (INR)', 'Base Earnings (INR)', 'OT Earnings (INR)', 'DT Earnings (INR)',
            'Gross Wages (INR)', 'Statutory Deductions (INR)', 'Net Payable Amount (INR)'
        ])

        for e in period.entries.all().select_related('employee__department'):
            writer.writerow([
                e.employee.employee_code,
                e.employee.full_name,
                e.employee.department.name if e.employee.department else 'General',
                e.employee.staff_type,
                e.working_days_count,
                float(e.regular_hours),
                float(e.ot_hours),
                float(e.dt_hours),
                float(e.total_hours),
                float(e.hourly_rate),
                float(e.base_pay),
                float(e.ot_pay),
                float(e.dt_pay),
                float(e.gross_pay),
                float(e.deductions),
                float(e.net_pay)
            ])

        writer.writerow([])
        writer.writerow([
            'GRAND TOTAL', '', '', '',
            '', float(period.total_regular_hours), float(period.total_ot_hours), float(period.total_dt_hours),
            float(period.total_regular_hours + period.total_ot_hours + period.total_dt_hours), '', '', '', '',
            float(period.total_gross_pay), float(period.total_deductions), float(period.total_net_payout)
        ])

        return response

class PayrollPayslipView(views.APIView):
    """
    Returns individual employee payslip details for printable salary slip.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, period_id, user_id):
        user = request.user
        if user.role == 'EMPLOYEE' and str(user.id) != str(user_id):
            return Response({'error': 'Unauthorized to view other employee payslips'}, status=status.HTTP_403_FORBIDDEN)

        try:
            entry = PayrollEntry.objects.select_related('payroll_period', 'employee__department').get(
                payroll_period_id=period_id,
                employee_id=user_id
            )
        except PayrollEntry.DoesNotExist:
            return Response({'error': 'Payslip record not found'}, status=status.HTTP_404_NOT_FOUND)

        return Response({
            'payslip_number': f"PAY-{entry.payroll_period.id:04d}-{entry.employee.id:04d}",
            'period_name': entry.payroll_period.name,
            'start_date': entry.payroll_period.start_date.strftime('%Y-%m-%d'),
            'end_date': entry.payroll_period.end_date.strftime('%Y-%m-%d'),
            'employee': {
                'id': entry.employee.id,
                'full_name': entry.employee.full_name,
                'employee_code': entry.employee.employee_code,
                'email': entry.employee.email,
                'department_name': entry.employee.department.name if entry.employee.department else 'General',
                'staff_type': entry.employee.staff_type,
                'role': entry.employee.role
            },
            'attendance': {
                'working_days': entry.working_days_count,
                'regular_hours': float(entry.regular_hours),
                'ot_hours': float(entry.ot_hours),
                'dt_hours': float(entry.dt_hours),
                'total_hours': float(entry.total_hours),
            },
            'rates': {
                'hourly_rate': float(entry.hourly_rate),
                'ot_rate': float(entry.ot_rate),
                'dt_rate': float(entry.dt_rate),
            },
            'earnings': [
                {'label': 'Basic Work Hours Pay', 'hours': float(entry.regular_hours), 'rate': float(entry.hourly_rate), 'amount': float(entry.base_pay)},
                {'label': 'Overtime Pay (1.5x OT)', 'hours': float(entry.ot_hours), 'rate': float(entry.ot_rate), 'amount': float(entry.ot_pay)},
                {'label': 'Double-Time Pay (2.0x DT)', 'hours': float(entry.dt_hours), 'rate': float(entry.dt_rate), 'amount': float(entry.dt_pay)},
                {'label': 'Allowances & Benefits', 'hours': 0, 'rate': 0, 'amount': float(entry.allowances)},
            ],
            'deductions': [
                {'label': 'Statutory Provident Fund & Tax (10%)', 'amount': float(entry.deductions)},
            ],
            'totals': {
                'gross_pay': float(entry.gross_pay),
                'total_deductions': float(entry.deductions),
                'net_pay': float(entry.net_pay),
            }
        })
