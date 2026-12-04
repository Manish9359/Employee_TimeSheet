import os
import sys
import getpass
import django

# Set up Django environment
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.contrib.auth import get_user_model

User = get_user_model()


def seed():
    print("Seeding database...")

    admin_user, created = User.objects.get_or_create(
        username="admin",
        defaults={
            "email": "admin@organization.com",
            "employee_code": "ADM001",
            "full_name": "System Admin",
            "role": "ADMIN",
            "is_staff": True,
            "is_superuser": True,
        }
    )

    admin_password = os.environ.get("SEED_ADMIN_PASSWORD")
    if not admin_password:
        admin_password = getpass.getpass("Enter password for seeded admin user: ")
    if not admin_password:
        raise ValueError("Admin password cannot be empty.")

    admin_user.is_first_login = False
    admin_user.plain_password = ""
    admin_user.set_password(admin_password)
    admin_user.save()

    if created:
        print("Created admin user.")
    else:
        print("Updated existing admin user.")


if __name__ == "__main__":
    seed()
