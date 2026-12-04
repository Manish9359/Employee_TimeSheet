from rest_framework import views, status, permissions
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from django.db import transaction
from decimal import Decimal

from .models import CostFormula
from .serializers import CostFormulaSerializer
from .formula_engine import calculate_user_rates, safe_eval_math

User = get_user_model()

class IsAdminUserOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'ADMIN'


class CostFormulaListCreateView(views.APIView):
    permission_classes = [IsAdminUserOnly]

    def get(self, request):
        formulas = CostFormula.objects.all()
        serializer = CostFormulaSerializer(formulas, many=True)
        return Response(serializer.data)

    def post(self, request):
        data = request.data.copy()
        # If setting as default, unset other defaults
        if data.get('is_default'):
            CostFormula.objects.filter(is_default=True).update(is_default=False)

        serializer = CostFormulaSerializer(data=data)
        if serializer.is_valid():
            formula = serializer.save()
            return Response(CostFormulaSerializer(formula).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class CostFormulaDetailView(views.APIView):
    permission_classes = [IsAdminUserOnly]

    def get_object(self, pk):
        try:
            return CostFormula.objects.get(pk=pk)
        except CostFormula.DoesNotExist:
            return None

    def get(self, request, pk):
        formula = self.get_object(pk)
        if not formula:
            return Response({'detail': 'Formula not found'}, status=status.HTTP_404_NOT_FOUND)
        return Response(CostFormulaSerializer(formula).data)

    def put(self, request, pk):
        formula = self.get_object(pk)
        if not formula:
            return Response({'detail': 'Formula not found'}, status=status.HTTP_404_NOT_FOUND)

        data = request.data.copy()
        if data.get('is_default'):
            CostFormula.objects.exclude(pk=pk).filter(is_default=True).update(is_default=False)

        serializer = CostFormulaSerializer(formula, data=data, partial=True)
        if serializer.is_valid():
            formula = serializer.save()
            return Response(CostFormulaSerializer(formula).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        formula = self.get_object(pk)
        if not formula:
            return Response({'detail': 'Formula not found'}, status=status.HTTP_404_NOT_FOUND)
        formula.delete()
        return Response({'message': 'Formula deleted successfully'}, status=status.HTTP_204_NO_CONTENT)


class CostFormulaPreviewView(views.APIView):
    """
    Simulate & Preview formula results for employees without making DB changes.
    """
    permission_classes = [IsAdminUserOnly]

    def post(self, request):
        formula_data = request.data.get('formula', {})
        target_role = request.data.get('target_role', 'ALL')
        target_staff_type = request.data.get('target_staff_type', 'ALL')
        target_dept_id = request.data.get('target_department')

        # Construct transient CostFormula instance for preview
        formula = CostFormula(
            name=formula_data.get('name', 'Preview Formula'),
            formula_type=formula_data.get('formula_type', 'CTC_DIVISOR'),
            working_days_office=int(formula_data.get('working_days_office', 22)),
            working_days_factory=int(formula_data.get('working_days_factory', 26)),
            daily_work_hours=Decimal(str(formula_data.get('daily_work_hours', 8.5))),
            overhead_pct=Decimal(str(formula_data.get('overhead_pct', 0))),
            fixed_allowance_hourly=Decimal(str(formula_data.get('fixed_allowance_hourly', 0))),
            billing_markup_pct=Decimal(str(formula_data.get('billing_markup_pct', 50))),
            custom_expression=formula_data.get('custom_expression', '')
        )

        users_qs = User.objects.filter(is_active=True).select_related('department')
        if target_role and target_role != 'ALL':
            users_qs = users_qs.filter(role=target_role)
        if target_staff_type and target_staff_type != 'ALL':
            users_qs = users_qs.filter(staff_type=target_staff_type)
        if target_dept_id:
            users_qs = users_qs.filter(department_id=target_dept_id)

        preview_rows = []
        total_old_cost = Decimal('0.00')
        total_new_cost = Decimal('0.00')

        for u in users_qs:
            try:
                new_hourly, new_billing = calculate_user_rates(u, formula)
            except Exception as e:
                new_hourly, new_billing = Decimal('0.00'), Decimal('0.00')

            diff = new_hourly - u.hourly_rate
            total_old_cost += u.hourly_rate
            total_new_cost += new_hourly

            preview_rows.append({
                'id': u.id,
                'employee_code': u.employee_code,
                'full_name': u.full_name,
                'role': u.role,
                'staff_type': u.staff_type,
                'department_name': u.department.name if u.department else 'No Department',
                'monthly_ctc': float(u.monthly_ctc),
                'current_hourly_rate': float(u.hourly_rate),
                'new_hourly_rate': float(new_hourly),
                'current_billing_rate': float(u.billing_rate),
                'new_billing_rate': float(new_billing),
                'hourly_diff': float(diff),
            })

        return Response({
            'total_users': len(preview_rows),
            'total_old_hourly_sum': float(total_old_cost),
            'total_new_hourly_sum': float(total_new_cost),
            'preview_rows': preview_rows[:150],  # Return preview batch
            'full_count': len(preview_rows)
        })


class CostFormulaBulkApplyView(views.APIView):
    """
    Execute and persist formula calculation across all matching users.
    """
    permission_classes = [IsAdminUserOnly]

    def post(self, request):
        formula_id = request.data.get('formula_id')
        target_role = request.data.get('target_role', 'ALL')
        target_staff_type = request.data.get('target_staff_type', 'ALL')
        target_dept_id = request.data.get('target_department')
        force_recalculate_all = request.data.get('force_all', True)

        try:
            formula = CostFormula.objects.get(pk=formula_id)
        except CostFormula.DoesNotExist:
            return Response({'detail': 'Specified formula does not exist.'}, status=status.HTTP_404_NOT_FOUND)

        users_qs = User.objects.filter(is_active=True)
        if target_role and target_role != 'ALL':
            users_qs = users_qs.filter(role=target_role)
        if target_staff_type and target_staff_type != 'ALL':
            users_qs = users_qs.filter(staff_type=target_staff_type)
        if target_dept_id:
            users_qs = users_qs.filter(department_id=target_dept_id)

        updated_count = 0
        with transaction.atomic():
            for u in users_qs:
                # Calculate new rates
                new_hourly, new_billing = calculate_user_rates(u, formula)
                u.hourly_rate = new_hourly
                u.billing_rate = new_billing
                u.applied_formula = formula
                u.save(update_fields=['hourly_rate', 'billing_rate', 'applied_formula'])
                updated_count += 1

        return Response({
            'message': f'Successfully evaluated and applied "{formula.name}" to {updated_count} employees.',
            'updated_count': updated_count,
            'formula_name': formula.name
        }, status=status.HTTP_200_OK)


class EvaluateExpressionView(views.APIView):
    """
    Live Excel expression sandbox evaluator for real-time testing in UI.
    """
    permission_classes = [IsAdminUserOnly]

    def post(self, request):
        expr = request.data.get('expression', '')
        sample_vars = request.data.get('sample_vars', {})

        if not expr:
            return Response({'error': 'No formula expression provided.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            from .formula_engine import evaluate_excel_expression, transform_excel_to_python
            transformed = transform_excel_to_python(expr)
            result = evaluate_excel_expression(expr, sample_vars)
            return Response({
                'success': True,
                'result': float(result),
                'transformed_python': transformed,
                'expression': expr
            }, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({
                'success': False,
                'error': str(e),
                'expression': expr
            }, status=status.HTTP_400_BAD_REQUEST)


class SeedDefaultFormulasView(views.APIView):
    """
    Initializes comprehensive enterprise HRM & Excel formula templates.
    """
    permission_classes = [IsAdminUserOnly]

    def post(self, request):
        defaults = [
            # 1. CTC Derivations
            {
                'name': '🏢 Standard Office Staff (22 Days × 8.5 Hrs)',
                'category': 'CTC_DERIVATION',
                'formula_type': 'CTC_DIVISOR',
                'description': 'Calculates hourly cost by dividing Monthly CTC by 187 standard monthly work hours (22 days × 8.5 hrs).',
                'excel_formula': '=(ctc / (working_days * daily_hours)) * (1 + overhead_pct / 100) + fixed_allowance',
                'working_days_office': 22,
                'working_days_factory': 26,
                'daily_work_hours': Decimal('8.50'),
                'overhead_pct': Decimal('0.00'),
                'fixed_allowance_hourly': Decimal('0.00'),
                'billing_markup_pct': Decimal('50.00'),
                'target_staff_type': 'OFFICE',
                'is_auto_apply': True,
                'is_default': True
            },
            {
                'name': '🏭 Factory Shift Staff (26 Days × 8.0 Hrs)',
                'category': 'CTC_DERIVATION',
                'formula_type': 'CTC_DIVISOR',
                'description': 'Calculates hourly cost by dividing Monthly CTC by 208 factory shift hours (26 days × 8.0 hrs).',
                'excel_formula': '=(ctc / (working_days * daily_hours)) * (1 + overhead_pct / 100) + fixed_allowance',
                'working_days_office': 22,
                'working_days_factory': 26,
                'daily_work_hours': Decimal('8.00'),
                'overhead_pct': Decimal('5.00'),
                'fixed_allowance_hourly': Decimal('0.00'),
                'billing_markup_pct': Decimal('40.00'),
                'target_staff_type': 'FACTORY',
                'is_auto_apply': True,
                'is_default': False
            },
            # 2. Clock-In & Time Conversion
            {
                'name': '⏱️ 15-Minute Clock-In Rounding',
                'category': 'TIME_CONVERSION',
                'formula_type': 'EXCEL_FORMULA',
                'description': 'Enforces corporate 15-minute rounding policy on clock-in and daily work hours.',
                'excel_formula': '=MROUND(daily_hours, 0.25)',
                'daily_work_hours': Decimal('8.50'),
                'is_auto_apply': False,
                'is_default': False
            },
            # 3. Break & Lunch Deductions
            {
                'name': '🥪 Conditional 30-Min Lunch Break (>6h Shifts)',
                'category': 'BREAK_DEDUCTION',
                'formula_type': 'EXCEL_FORMULA',
                'description': 'Automatically deducts 30 minutes (0.5 hr) unpaid lunch only if a daily shift exceeds 6 hours.',
                'excel_formula': '=IF(daily_hours > 6, daily_hours - 0.5, daily_hours)',
                'daily_work_hours': Decimal('8.50'),
                'is_auto_apply': False,
                'is_default': False
            },
            # 4. Overtime Threshold Tracking
            {
                'name': '⚡ Standard 8-Hour Daily Overtime (OT)',
                'category': 'OVERTIME_THRESHOLD',
                'formula_type': 'EXCEL_FORMULA',
                'description': 'Isolates and computes overtime hours worked exceeding 8 hours in a single daily shift.',
                'excel_formula': '=MAX(0, daily_hours - 8)',
                'ot_multiplier': Decimal('1.50'),
                'daily_work_hours': Decimal('8.00'),
                'is_auto_apply': False,
                'is_default': False
            },
            {
                'name': '🚀 Double-Time Premium Threshold (>12h Shifts)',
                'category': 'OVERTIME_THRESHOLD',
                'formula_type': 'EXCEL_FORMULA',
                'description': 'Calculates statutory double-time premium hours for extended shifts over 12 hours.',
                'excel_formula': '=IF(daily_hours > 12, daily_hours - 12, 0)',
                'dt_multiplier': Decimal('2.00'),
                'daily_work_hours': Decimal('12.00'),
                'is_auto_apply': False,
                'is_default': False
            },
            # 5. Payroll Wage Multipliers
            {
                'name': '💰 Statutory Payroll Multiplier (Base + 1.5x OT + 2.0x DT)',
                'category': 'PAYROLL_WAGE',
                'formula_type': 'EXCEL_FORMULA',
                'description': 'Calculates complete gross shift earnings with 1.0x Regular + 1.5x Overtime + 2.0x Double Time.',
                'excel_formula': '=(regular_hours * hourly_rate) + (ot_hours * hourly_rate * 1.5) + (dt_hours * hourly_rate * 2.0)',
                'ot_multiplier': Decimal('1.50'),
                'dt_multiplier': Decimal('2.00'),
                'is_auto_apply': False,
                'is_default': False
            },
            # 6. Shift Differentials & Leave Integration
            {
                'name': '🏖️ Paid Leave & Holiday Hours Integration',
                'category': 'SHIFT_DIFFERENTIAL',
                'formula_type': 'EXCEL_FORMULA',
                'description': 'Aggregates worked shift hours, paid sick leave, and paid holiday hours into total payable hours.',
                'excel_formula': '=SUM(worked_hours, sick_hours, holiday_hours)',
                'is_auto_apply': False,
                'is_default': False
            },
            {
                'name': '⚡ Engineering & Plant Burdened Cost (+15% Overhead)',
                'category': 'CTC_DERIVATION',
                'formula_type': 'OVERHEAD_BURDEN',
                'description': 'Adds 15% plant overhead burden to base hourly cost plus ₹50/hr statutory benefits.',
                'working_days_office': 22,
                'working_days_factory': 26,
                'daily_work_hours': Decimal('8.50'),
                'overhead_pct': Decimal('15.00'),
                'fixed_allowance_hourly': Decimal('50.00'),
                'billing_markup_pct': Decimal('60.00'),
                'is_auto_apply': False,
                'is_default': False
            }
        ]

        created = 0
        for item in defaults:
            obj, is_new = CostFormula.objects.get_or_create(name=item['name'], defaults=item)
            if is_new:
                created += 1
            else:
                # Update fields if already exists
                for k, v in item.items():
                    setattr(obj, k, v)
                obj.save()

        return Response({
            'message': f'Default HRM & Excel formula templates initialized ({len(defaults)} templates ready).',
            'total_formulas': CostFormula.objects.count()
        })

