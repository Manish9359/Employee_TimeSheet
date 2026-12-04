import math
import re
from decimal import Decimal

def mround(val, multiple):
    """
    Excel MROUND function: rounds a number to the nearest specified multiple.
    e.g. MROUND(7.38, 0.25) -> 7.5
    """
    if multiple == 0:
        return 0.0
    return round(float(val) / float(multiple)) * float(multiple)

def parse_timevalue(val):
    """
    Excel TIMEVALUE function: converts string like '08:30 AM' or '17:45' to decimal day or hours.
    Returns decimal hours (e.g. '08:30' -> 8.5)
    """
    if isinstance(val, (int, float)):
        return float(val)
    val_str = str(val).strip().upper()
    
    # Handle HH:MM:SS or HH:MM AM/PM
    match = re.match(r'^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$', val_str)
    if match:
        h = int(match.group(1))
        m = int(match.group(2))
        s = int(match.group(3) or 0)
        ampm = match.group(4)
        if ampm == 'PM' and h < 12:
            h += 12
        elif ampm == 'AM' and h == 12:
            h = 0
        return h + (m / 60.0) + (s / 3600.0)
    try:
        return float(val_str)
    except ValueError:
        return 0.0


def transform_excel_to_python(expr: str) -> str:
    """
    Translates Excel formula syntax into safely evaluatable Python expression.
    e.g.:
      =IF(Daily_Hours > 6, Daily_Hours - 0.5, Daily_Hours)
      -> (Daily_Hours - 0.5) if (Daily_Hours > 6) else (Daily_Hours)
      
      =MROUND(Daily_Hours, 0.25)
      -> mround(Daily_Hours, 0.25)
      
      =MAX(0, Daily_Hours - 8)
      -> max(0, Daily_Hours - 8)
      
      =SUM(a, b, c)
      -> sum([a, b, c])
    """
    if not expr:
        return '0.0'
        
    s = expr.strip()
    if s.startswith('='):
        s = s[1:].strip()

    # Convert comparison '=' to '==' (when not part of >=, <=, !=, ==)
    s = re.sub(r'(?<![><!=])=(?!=)', '==', s)
    # Convert '<>' to '!='
    s = s.replace('<>', '!=')

    # Convert IF(cond, true_part, false_part) recursively
    # Match innermost IF(...)
    while True:
        if_match = re.search(r'\bIF\s*\(([^()]+)\)', s, re.IGNORECASE)
        if not if_match:
            break
        inside = if_match.group(1)
        # Split by comma taking into account nesting
        parts = [p.strip() for p in inside.split(',')]
        if len(parts) == 3:
            cond, true_val, false_val = parts
            replacement = f"(({true_val}) if ({cond}) else ({false_val}))"
            s = s[:if_match.start()] + replacement + s[if_match.end():]
        elif len(parts) == 2:
            cond, true_val = parts
            replacement = f"(({true_val}) if ({cond}) else 0.0)"
            s = s[:if_match.start()] + replacement + s[if_match.end():]
        else:
            break

    # Convert MROUND(val, mult) -> mround(val, mult)
    s = re.sub(r'\bMROUND\b', 'mround', s, flags=re.IGNORECASE)
    # Convert TIMEVALUE(val) -> parse_timevalue(val)
    s = re.sub(r'\bTIMEVALUE\b', 'parse_timevalue', s, flags=re.IGNORECASE)
    # Convert ABS(val) -> abs(val)
    s = re.sub(r'\bABS\b', 'abs', s, flags=re.IGNORECASE)
    # Convert MAX(a, b) -> max(a, b)
    s = re.sub(r'\bMAX\b', 'max', s, flags=re.IGNORECASE)
    # Convert MIN(a, b) -> min(a, b)
    s = re.sub(r'\bMIN\b', 'min', s, flags=re.IGNORECASE)
    # Convert ROUND(a, b) -> round(a, b)
    s = re.sub(r'\bROUND\b', 'round', s, flags=re.IGNORECASE)

    # Convert SUM(a, b, c) -> sum([a, b, c])
    sum_match = re.search(r'\bSUM\s*\(([^()]+)\)', s, re.IGNORECASE)
    while sum_match:
        inside = sum_match.group(1)
        replacement = f"sum([{inside}])"
        s = s[:sum_match.start()] + replacement + s[sum_match.end():]
        sum_match = re.search(r'\bSUM\s*\(([^()]+)\)', s, re.IGNORECASE)

    return s


def evaluate_excel_expression(expression: str, variables: dict) -> Decimal:
    """
    Evaluates an Excel/HRM formula with provided variables dictionary.
    """
    if not expression or not expression.strip():
        return Decimal('0.00')

    transformed = transform_excel_to_python(expression)

    # Prepare normalized variable dictionary (case-insensitive keys)
    norm_vars = {}
    for k, v in variables.items():
        try:
            norm_vars[k.lower()] = float(v) if v is not None else 0.0
        except (ValueError, TypeError):
            norm_vars[k.lower()] = 0.0

    # Safe built-in functions
    safe_env = {
        '__builtins__': None,
        'mround': mround,
        'parse_timevalue': parse_timevalue,
        'abs': abs,
        'max': max,
        'min': min,
        'round': round,
        'sum': sum,
    }

    # Replace variable names in expression with safe dictionary lookups or direct replacement
    expr_to_eval = transformed
    for var_name, var_val in sorted(norm_vars.items(), key=lambda x: len(x[0]), reverse=True):
        expr_to_eval = re.sub(rf'\b{var_name}\b', f'({var_val})', expr_to_eval, flags=re.IGNORECASE)

    try:
        res = eval(expr_to_eval, safe_env, {})
        if isinstance(res, (int, float)):
            if math.isnan(res) or math.isinf(res):
                return Decimal('0.00')
            return Decimal(str(round(res, 2)))
        return Decimal('0.00')
    except Exception as e:
        raise ValueError(f"Formula evaluation error: {str(e)} in [{expression}]")


def calculate_user_rates(user, formula):
    """
    Calculate (hourly_rate, billing_rate) for a user based on any CostFormula rule.
    """
    ctc = Decimal(str(user.monthly_ctc or 0))
    current_hourly = Decimal(str(user.hourly_rate or 0))
    
    is_factory = (getattr(user, 'staff_type', 'OFFICE') == 'FACTORY')
    working_days = Decimal(str(formula.working_days_factory if is_factory else formula.working_days_office))
    daily_hours = Decimal(str(formula.daily_work_hours or 8.5))
    overhead_pct = Decimal(str(formula.overhead_pct or 0))
    fixed_allowance = Decimal(str(formula.fixed_allowance_hourly or 0))
    markup_pct = Decimal(str(formula.billing_markup_pct or 50))
    ot_mult = Decimal(str(getattr(formula, 'ot_multiplier', 1.5) or 1.5))
    dt_mult = Decimal(str(getattr(formula, 'dt_multiplier', 2.0) or 2.0))

    calc_hourly = Decimal('0.00')
    calc_billing = Decimal('0.00')

    # Excel-style formula or Custom expression evaluation
    formula_expr = formula.excel_formula or formula.custom_expression

    if formula.formula_type == 'EXCEL_FORMULA' or (formula_expr and formula_expr.strip().startswith('=')):
        vars_dict = {
            'ctc': float(ctc),
            'monthly_ctc': float(ctc),
            'working_days': float(working_days),
            'daily_hours': float(daily_hours),
            'weekly_hours': float(working_days * daily_hours / Decimal('4.33')),
            'hourly_rate': float(current_hourly),
            'rate': float(current_hourly),
            'regular_hours': 8.0,
            'ot_hours': 2.0,
            'dt_hours': 1.0,
            'overhead_pct': float(overhead_pct),
            'fixed_allowance': float(fixed_allowance),
            'markup_pct': float(markup_pct),
            'ot_multiplier': float(ot_mult),
            'dt_multiplier': float(dt_mult),
        }
        calc_hourly = evaluate_excel_expression(formula_expr, vars_dict)
        calc_billing = calc_hourly * (Decimal('1') + (markup_pct / Decimal('100')))

    elif formula.formula_type == 'OVERTIME_WAGE':
        calc_hourly = current_hourly if current_hourly > 0 else (ctc / (working_days * daily_hours) if (working_days * daily_hours) > 0 else Decimal('0.00'))
        calc_billing = calc_hourly * (Decimal('1') + (markup_pct / Decimal('100')))

    elif formula.formula_type == 'CTC_DIVISOR':
        total_month_hours = working_days * daily_hours
        if total_month_hours > 0:
            base_hourly = ctc / total_month_hours
            calc_hourly = base_hourly * (Decimal('1') + (overhead_pct / Decimal('100'))) + fixed_allowance
        else:
            calc_hourly = current_hourly

        calc_billing = calc_hourly * (Decimal('1') + (markup_pct / Decimal('100')))

    elif formula.formula_type == 'OVERHEAD_BURDEN':
        base_hourly = current_hourly
        if base_hourly == Decimal('0.00') and ctc > Decimal('0.00'):
            total_month_hours = working_days * daily_hours
            if total_month_hours > 0:
                base_hourly = ctc / total_month_hours
        
        calc_hourly = base_hourly * (Decimal('1') + (overhead_pct / Decimal('100'))) + fixed_allowance
        calc_billing = calc_hourly * (Decimal('1') + (markup_pct / Decimal('100')))

    elif formula.formula_type == 'BILLING_MARKUP':
        calc_hourly = current_hourly
        calc_billing = calc_hourly * (Decimal('1') + (markup_pct / Decimal('100')))

    elif formula.formula_type == 'CUSTOM_EXPRESSION':
        vars_dict = {
            'ctc': float(ctc),
            'monthly_ctc': float(ctc),
            'working_days': float(working_days),
            'daily_hours': float(daily_hours),
            'hourly_rate': float(current_hourly),
            'overhead_pct': float(overhead_pct),
            'fixed_allowance': float(fixed_allowance),
            'markup_pct': float(markup_pct),
        }
        calc_hourly = evaluate_excel_expression(formula.custom_expression, vars_dict)
        calc_billing = calc_hourly * (Decimal('1') + (markup_pct / Decimal('100')))

    calc_hourly = round(calc_hourly, 2)
    calc_billing = round(calc_billing, 2)

    return max(Decimal('0.00'), calc_hourly), max(Decimal('0.00'), calc_billing)

# Alias for backward compatibility
safe_eval_math = evaluate_excel_expression
