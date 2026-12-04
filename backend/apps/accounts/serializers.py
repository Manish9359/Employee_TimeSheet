from rest_framework import serializers
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        # Support login via Username OR Email OR Employee Code
        login_id = attrs.get("username")
        password = attrs.get("password")
        
        user = None
        # Try username match
        try:
            user = User.objects.get(username=login_id)
        except User.DoesNotExist:
            # Try email match
            try:
                user = User.objects.get(email=login_id)
            except User.DoesNotExist:
                # Try employee code match
                try:
                    user = User.objects.get(employee_code=login_id)
                except User.DoesNotExist:
                    pass

        if user and user.check_password(password):
            # Override username parameter with matching username for SimpleJWT
            attrs["username"] = user.username
        
        data = super().validate(attrs)
        
        # Include complete user details in the API response
        data['user'] = {
            'id': self.user.id,
            'username': self.user.username,
            'email': self.user.email,
            'full_name': self.user.full_name,
            'employee_code': self.user.employee_code,
            'role': self.user.role,
            'staff_type': self.user.staff_type,
            'department_id': self.user.department.id if self.user.department else None,
            'department_code': self.user.department.code if self.user.department else None,
            'department_name': self.user.department.name if self.user.department else None,
            'is_first_login': self.user.is_first_login,
        }
        return data

from .models import CostFormula
from .formula_engine import calculate_user_rates

class CostFormulaSerializer(serializers.ModelSerializer):
    applied_users_count = serializers.IntegerField(source='applied_users.count', read_only=True)
    target_department_name = serializers.CharField(source='target_department.name', read_only=True)
    formula_type_display = serializers.CharField(source='get_formula_type_display', read_only=True)

    class Meta:
        model = CostFormula
        fields = '__all__'


class UserSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    department_code = serializers.CharField(source='department.code', read_only=True)
    applied_formula_name = serializers.CharField(source='applied_formula.name', read_only=True)
    
    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'employee_code', 'full_name',
            'role', 'staff_type', 'department', 'department_name', 'department_code',
            'monthly_ctc', 'hourly_rate', 'billing_rate', 'currency',
            'applied_formula', 'applied_formula_name',
            'is_active', 'is_first_login', 'plain_password', 'date_joined', 'last_login'
        ]
        read_only_fields = ['date_joined', 'last_login']
        extra_kwargs = {
            'password': {'write_only': True, 'required': False}
        }
        
    def create(self, validated_data):
        from django.utils.crypto import get_random_string
        emp_code = validated_data.get('employee_code') or validated_data.get('username') or get_random_string(12)
        password = validated_data.pop('password', emp_code)  # Default password is the employee_code
        user = User(**validated_data)
        
        # Auto-apply formula if available and hourly_rate is not explicitly provided
        formula = user.applied_formula or CostFormula.objects.filter(is_default=True, is_auto_apply=True).first()
        if formula and user.monthly_ctc and (not user.hourly_rate or user.hourly_rate == 0):
            user.applied_formula = formula
            calc_hourly, calc_billing = calculate_user_rates(user, formula)
            user.hourly_rate = calc_hourly
            user.billing_rate = calc_billing

        user.set_password(password)
        user.plain_password = password
        user.is_first_login = True
        user.save()
        return user
        
    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        # If monthly_ctc or staff_type changed, re-calculate if auto-apply formula exists
        formula = instance.applied_formula or CostFormula.objects.filter(is_default=True, is_auto_apply=True).first()
        if formula and formula.is_auto_apply and instance.monthly_ctc and 'hourly_rate' not in validated_data:
            instance.applied_formula = formula
            calc_hourly, calc_billing = calculate_user_rates(instance, formula)
            instance.hourly_rate = calc_hourly
            instance.billing_rate = calc_billing

        if password:
            instance.set_password(password)
            instance.plain_password = password
        instance.save()
        return instance

