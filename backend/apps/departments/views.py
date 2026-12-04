from rest_framework import viewsets, permissions
from .models import Department
from .serializers import DepartmentSerializer
from accounts.permissions import IsAdmin
from audit.utils import log_action
from django.forms.models import model_to_dict

def get_serializable_dict(instance):
    try:
        d = model_to_dict(instance)
        for k, v in list(d.items()):
            if not isinstance(v, (str, int, float, bool, type(None))):
                d[k] = str(v)
        return d
    except Exception:
        return {}

class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all().order_by('name')
    serializer_class = DepartmentSerializer

    def get_permissions(self):
        # Authenticated users can list/retrieve; only Admin can mutate departments
        if self.action in ['list', 'retrieve']:
            return [permissions.IsAuthenticated()]
        return [IsAdmin()]

    def perform_create(self, serializer):
        dept = serializer.save()
        log_action(
            action="CREATE_DEPARTMENT",
            model_name="Department",
            record_id=dept.id,
            new_data=get_serializable_dict(dept),
            reason="Department created by administrator"
        )

    def perform_update(self, serializer):
        old_dept = self.get_object()
        previous_data = get_serializable_dict(old_dept)
        
        dept = serializer.save()
        
        log_action(
            action="UPDATE_DEPARTMENT",
            model_name="Department",
            record_id=dept.id,
            previous_data=previous_data,
            new_data=get_serializable_dict(dept),
            reason="Department updated by administrator"
        )

    def perform_destroy(self, instance):
        record_id = instance.id
        code = instance.code
        previous_data = get_serializable_dict(instance)
        
        instance.delete()
        
        log_action(
            action="DELETE_DEPARTMENT",
            model_name="Department",
            record_id=record_id,
            previous_data=previous_data,
            reason=f"Department {code} deleted by administrator"
        )
