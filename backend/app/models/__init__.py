"""
Models package — import all models here so Flask-Migrate auto-discovers them.
Import order matters: Role and Permission before User (FK references).
"""
from app.models.role import Role
from app.models.permission import Permission, role_permissions
from app.models.user import User
from app.models.customer import Customer
from app.models.device import Device
from app.models.alert import Alert
from app.models.child import Child
from app.models.parent_profile import ParentProfile
from app.models.safe_location import SafeLocation, safe_location_children
from app.models.emergency_escalation import EmergencyEscalation
from app.models.emergency_assignment import EmergencyAssignment
from app.models.device_safety_state import DeviceSafetyState
from app.models.police_station import PoliceStation

__all__ = ['Role', 'Permission', 'role_permissions', 'User', 'Customer', 'Device', 'Alert', 'Child', 'ParentProfile', 'SafeLocation', 'safe_location_children', 'EmergencyEscalation', 'EmergencyAssignment', 'DeviceSafetyState']

