"""Creates police emergencies only when distinct sensor events meet the configured window."""
from datetime import datetime, timezone, timedelta

from app.extensions import db
from app.models.alert import Alert
from app.models.device import Device
from app.models.emergency_escalation import EmergencyEscalation
from app.models.emergency_assignment import EmergencyAssignment
from app.services.geo import nearest_officer


DEFAULT_ESCALATION_WINDOW_MINUTES = 5
DEFAULT_RESPONSE_DEADLINE_MINUTES = 5


def evaluate_device_events(device: Device, window_minutes: int = DEFAULT_ESCALATION_WINDOW_MINUTES):
    """Return an active escalation only for two or more *different* recent sensors."""
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)
    events = (Alert.query.filter(Alert.device_id == device.id, Alert.created_at >= cutoff)
              .order_by(Alert.created_at.asc()).all())
    sensor_types = sorted({event.alert_type for event in events})
    if len(sensor_types) < 2:
        return None

    escalation = (EmergencyEscalation.query
                  .filter_by(device_id=device.id, status='active')
                  .order_by(EmergencyEscalation.created_at.desc()).first())
    threat = 'CRITICAL' if len(sensor_types) >= 3 else 'HIGH'
    if not escalation:
        escalation = EmergencyEscalation(
            device_id=device.id, customer_id=device.customer_id, status='active',
            threat_level=threat, sensor_types=sensor_types, event_count=len(events),
            first_event_at=events[0].created_at, last_event_at=events[-1].created_at,
        )
        db.session.add(escalation)
        db.session.flush()
        _assign_nearest_officer(escalation, device)
    else:
        escalation.sensor_types = sensor_types
        escalation.threat_level = threat
        escalation.event_count = len(events)
        escalation.last_event_at = events[-1].created_at
    return escalation


def _assign_nearest_officer(escalation: EmergencyEscalation, device: Device) -> None:
    if device.last_latitude is None or device.last_longitude is None:
        return
    match = nearest_officer(device.last_latitude, device.last_longitude)
    if not match:
        return
    officer, distance_km = match
    assign_officer(escalation, officer.id, distance_km=distance_km, reason='Automatic nearest eligible officer assignment')


def assign_officer(escalation: EmergencyEscalation, officer_id: int, *, assigned_by_user_id: int | None = None,
                   reason: str | None = None, distance_km: float | None = None) -> EmergencyAssignment:
    """Reassign without closing the emergency and retain every assignment."""
    current = (EmergencyAssignment.query.filter_by(escalation_id=escalation.id, status='assigned')
               .order_by(EmergencyAssignment.assigned_at.desc()).first())
    if current:
        current.status = 'reassigned'
    assignment = EmergencyAssignment(
        escalation_id=escalation.id, officer_id=officer_id, assigned_by_user_id=assigned_by_user_id,
        reason=reason, status='assigned',
    )
    escalation.assigned_officer_id = officer_id
    escalation.assigned_distance_km = distance_km
    escalation.response_deadline_at = datetime.now(timezone.utc) + timedelta(minutes=DEFAULT_RESPONSE_DEADLINE_MINUTES)
    db.session.add(assignment)
    return assignment
