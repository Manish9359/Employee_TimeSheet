from .models import AuditLog
from .middleware import get_current_user, get_current_ip

def log_action(action, model_name=None, record_id=None, previous_data=None, new_data=None, reason=None, user=None):
    # Fallback to current thread-local user if not specified
    if user is None:
        user = get_current_user()
    ip = get_current_ip()
    
    return AuditLog.objects.create(
        user=user,
        action=action,
        model_name=model_name,
        record_id=str(record_id) if record_id else None,
        previous_data=previous_data,
        new_data=new_data,
        reason=reason,
        ip_address=ip
    )
