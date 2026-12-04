from rest_framework import serializers
from .models import Department

class DepartmentSerializer(serializers.ModelSerializer):
    department_head_name = serializers.CharField(source='department_head.full_name', read_only=True)
    department_head_code = serializers.CharField(source='department_head.employee_code', read_only=True)

    class Meta:
        model = Department
        fields = [
            'id', 'name', 'code', 'department_head',
            'department_head_name', 'department_head_code', 'is_active'
        ]
