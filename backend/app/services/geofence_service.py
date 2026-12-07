"""Safe-zone transition detection from real device telemetry only."""
from math import asin, cos, radians, sin, sqrt

from app.extensions import db
from app.models.alert import Alert
from app.models.child import Child
from app.models.device import Device
from app.models.device_safety_state import DeviceSafetyState
from app.models.safe_location import SafeLocation


def _distance_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    earth_radius_m = 6_371_000
    delta_lat = radians(lat2 - lat1)
    delta_lng = radians(lng2 - lng1)
    value = sin(delta_lat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(delta_lng / 2) ** 2
    return earth_radius_m * 2 * asin(sqrt(value))


def evaluate_safe_zone(device: Device) -> Alert | None:
    """Persist a transition and create one geofence alert only after a state change."""
    if device.last_latitude is None or device.last_longitude is None or device.child_id is None:
        return None
    locations = (SafeLocation.query.join(SafeLocation.children)
                 .filter(Child.id == device.child_id).all())
    if not locations:
        return None
    inside = any(
        _distance_meters(device.last_latitude, device.last_longitude, location.latitude, location.longitude) <= location.radius_meters
        for location in locations
    )
    state = db.session.get(DeviceSafetyState, device.id)
    if not state:
        db.session.add(DeviceSafetyState(device_id=device.id, is_in_safe_zone=inside))
        return None
    if state.is_in_safe_zone == inside:
        return None
    state.is_in_safe_zone = inside
    child_name = device.child.name if device.child else device.child_name or 'Child'
    message = (f'{child_name} entered a configured safe zone.' if inside
               else f'{child_name} left all configured safe zones.')
    alert = Alert(
        alert_type='geofence', severity='info' if inside else 'warning', message=message,
        device_id=device.id, customer_id=device.customer_id,
    )
    db.session.add(alert)
    return alert
