"""Police-officer dashboard — critical & unacknowledged alerts system-wide, with multi-sensor escalation."""
from datetime import datetime, timezone, timedelta
from flask import Blueprint, request
from flask_jwt_extended import get_jwt_identity
from marshmallow import Schema, ValidationError, fields, validate

from app.extensions import db
from app.models.alert import Alert
from app.models.device import Device
from app.models.emergency_assignment import EmergencyAssignment
from app.models.emergency_escalation import EmergencyEscalation
from app.models.user import User
from app.utils.decorators import role_required_any
from app.utils.responses import success_response, error_response

dashboard_police_bp = Blueprint('dashboard_police', __name__)


def _officer_can_access_device(user: User, device_id: int | None) -> bool:
    if user.role and user.role.name == 'admin':
        return True
    if device_id is None:
        return False
    return EmergencyEscalation.query.filter(
        EmergencyEscalation.assigned_officer_id == user.id,
        EmergencyEscalation.device_id == device_id,
        EmergencyEscalation.status.in_(('active', 'acknowledged')),
    ).first() is not None


def _detect_escalations(window_minutes: int = 5):
    """
    Multi-sensor escalation: find devices where 2+ DIFFERENT alert types
    fired within `window_minutes` minutes and are unacknowledged.
    Returns list of dicts: { device, alerts, sensor_count, threat_level }
    """
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)

    # Get all unacknowledged alerts in the window
    recent = (
        Alert.query
        .filter(
            Alert.acknowledged == False,  # noqa: E712
            Alert.created_at >= cutoff,
            Alert.device_id.isnot(None),
        )
        .order_by(Alert.created_at.desc())
        .all()
    )

    # Group by device_id
    device_map: dict = {}
    for alert in recent:
        did = alert.device_id
        if did not in device_map:
            device_map[did] = []
        device_map[did].append(alert)

    escalations = []
    for device_id, alerts in device_map.items():
        # Count distinct sensor types
        sensor_types = {a.alert_type for a in alerts}
        if len(sensor_types) >= 2:
            device = db.session.get(Device, device_id)
            if not device:
                continue
            # Threat level: 2 sensors = HIGH, 3+ = CRITICAL
            threat = 'CRITICAL' if len(sensor_types) >= 3 else 'HIGH'
            escalations.append({
                'device_id':    device_id,
                'device_name':  device.name,
                'serial_number': device.serial_number,
                'last_latitude':  device.last_latitude,
                'last_longitude': device.last_longitude,
                'sensor_types': list(sensor_types),
                'sensor_count': len(sensor_types),
                'alert_count':  len(alerts),
                'threat_level': threat,
                'alerts':       [a.to_dict() for a in alerts],
                'latest_alert': alerts[0].created_at.isoformat() if alerts else None,
            })

    # Sort by sensor_count descending (most sensors = most urgent)
    escalations.sort(key=lambda x: x['sensor_count'], reverse=True)
    return escalations


def _active_escalations(officer_id: int | None = None) -> list[dict]:
    """Dashboard projection of persisted emergencies and their assignment state."""
    query = EmergencyEscalation.query.filter(EmergencyEscalation.status.in_(('active', 'acknowledged')))
    if officer_id is not None:
        query = query.filter(EmergencyEscalation.assigned_officer_id == officer_id)
    records = query.order_by(EmergencyEscalation.last_event_at.desc()).all()
    result = []
    for escalation in records:
        device = escalation.device
        payload = escalation.to_dict()
        payload.update({
            'device_name': device.name if device else None,
            'serial_number': device.serial_number if device else None,
            'last_latitude': device.last_latitude if device else None,
            'last_longitude': device.last_longitude if device else None,
            'latest_alert': escalation.last_event_at.isoformat() if escalation.last_event_at else None,
        })
        result.append(payload)
    return result


@dashboard_police_bp.route('/summary', methods=['GET'])
@role_required_any('police_officer', 'admin')
def police_summary():
    """Return critical / high-severity incidents for law-enforcement response."""
    page     = request.args.get('page', 1, type=int)
    per_page = min(request.args.get('per_page', 20, type=int), 100)
    window   = request.args.get('window', 5, type=int)  # escalation window in minutes
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)
    is_admin = bool(user.role and user.role.name == 'admin')
    assigned_device_ids = [row[0] for row in db.session.query(EmergencyEscalation.device_id).filter(
        EmergencyEscalation.assigned_officer_id == user_id,
        EmergencyEscalation.status.in_(('active', 'acknowledged')),
    ).all()]

    # Active unacknowledged critical alerts
    critical_q = (
        Alert.query
        .filter(Alert.acknowledged == False, Alert.severity == 'critical')  # noqa: E712
        .order_by(Alert.created_at.desc())
    )
    if not is_admin:
        critical_q = critical_q.filter(Alert.device_id.in_(assigned_device_ids)) if assigned_device_ids else critical_q.filter(Alert.id == -1)
    total_critical = critical_q.count()
    critical_alerts = critical_q.offset((page - 1) * per_page).limit(per_page).all()

    open_q = Alert.query.filter_by(acknowledged=False)
    if not is_admin:
        open_q = open_q.filter(Alert.device_id.in_(assigned_device_ids)) if assigned_device_ids else open_q.filter(Alert.id == -1)
    total_open = open_q.count()

    # Devices with critical alerts
    critical_device_ids = {a.device_id for a in critical_alerts if a.device_id}
    incident_devices = Device.query.filter(Device.id.in_(critical_device_ids)).all() if critical_device_ids else []

    # SOS events
    sos_alerts = (
        Alert.query
        .filter(Alert.alert_type == 'sos', Alert.acknowledged == False)  # noqa: E712
        .order_by(Alert.created_at.desc())
    )
    if not is_admin:
        sos_alerts = sos_alerts.filter(Alert.device_id.in_(assigned_device_ids)) if assigned_device_ids else sos_alerts.filter(Alert.id == -1)
    sos_alerts = sos_alerts.limit(10).all()

    assigned = (EmergencyEscalation.query.filter(
        EmergencyEscalation.assigned_officer_id == user_id,
        EmergencyEscalation.status.in_(('active', 'acknowledged')),
    ).order_by(EmergencyEscalation.last_event_at.desc()).limit(30).all())

    # Multi-sensor escalations (the key feature)
    escalations = _active_escalations(None if is_admin else user_id)

    # All recent unacknowledged (for the full feed)
    all_open = open_q.order_by(Alert.created_at.desc()).limit(50).all()

    return success_response(
        data={
            'counts': {
                'total_open_alerts':       total_open,
                'critical_unacknowledged': total_critical,
                'active_sos':              len(sos_alerts),
                'incident_devices':        len(incident_devices),
                'escalations':             len(escalations),
                'assigned_to_me':          len(assigned),
            },
            'escalations':      escalations,
            'assigned_to_me':   [a.to_dict() for a in assigned],
            'critical_alerts':  [a.to_dict() for a in critical_alerts],
            'sos_alerts':       [a.to_dict() for a in sos_alerts],
            'all_open_alerts':  [a.to_dict() for a in all_open],
            'incident_devices': [d.to_dict() for d in incident_devices],
            'pagination': {
                'page': page,
                'per_page': per_page,
                'total': total_critical,
            },
        },
        message='Police dashboard summary',
    )


@dashboard_police_bp.route('/escalations', methods=['GET'])
@role_required_any('police_officer', 'admin')
def get_escalations():
    """Dedicated endpoint for multi-sensor escalation detection."""
    window = request.args.get('window', 5, type=int)
    user = db.session.get(User, int(get_jwt_identity()))
    escalations = _active_escalations(None if user.role and user.role.name == 'admin' else user.id)
    return success_response(
        data={
            'escalations': escalations,
            'count': len(escalations),
            'window_minutes': window,
            'checked_at': datetime.now(timezone.utc).isoformat(),
        },
        message=f'{len(escalations)} escalation(s) detected in last {window} minutes',
    )


@dashboard_police_bp.route('/escalations/<int:escalation_id>/acknowledge', methods=['POST'])
@role_required_any('police_officer', 'admin')
def acknowledge_escalation(escalation_id: int):
    """Record an officer response without resolving or closing the emergency."""
    escalation = db.session.get(EmergencyEscalation, escalation_id)
    if not escalation or escalation.status not in ('active', 'acknowledged'):
        return error_response('Active escalation not found', status_code=404)
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)
    if user.role.name == 'police_officer' and escalation.assigned_officer_id != user_id:
        return error_response('This escalation is not assigned to you', status_code=403)
    assignment = (EmergencyAssignment.query.filter_by(escalation_id=escalation.id, officer_id=escalation.assigned_officer_id, status='assigned')
                  .order_by(EmergencyAssignment.assigned_at.desc()).first())
    if not assignment:
        return error_response('Current assignment not found', status_code=409)
    assignment.status = 'acknowledged'
    assignment.acknowledged_at = datetime.now(timezone.utc)
    escalation.status = 'acknowledged'
    db.session.commit()
    return success_response(data={'escalation': escalation.to_dict()}, message='Emergency acknowledgement recorded')


@dashboard_police_bp.route('/acknowledge/<int:alert_id>', methods=['POST'])
@role_required_any('police_officer', 'admin')
def acknowledge_alert(alert_id: int):
    """Acknowledge a single alert."""
    alert = db.session.get(Alert, alert_id)
    if not alert:
        return error_response('Alert not found', status_code=404)
    user = db.session.get(User, int(get_jwt_identity()))
    if not _officer_can_access_device(user, alert.device_id):
        return error_response('Alert is not assigned to you', status_code=403)
    alert.acknowledged = True
    db.session.commit()
    return success_response(data={'alert': alert.to_dict()}, message='Alert acknowledged')


@dashboard_police_bp.route('/acknowledge-all-device/<int:device_id>', methods=['POST'])
@role_required_any('police_officer', 'admin')
def acknowledge_all_device(device_id: int):
    """Acknowledge ALL open alerts for a device — used to close a full incident."""
    user = db.session.get(User, int(get_jwt_identity()))
    if not _officer_can_access_device(user, device_id):
        return error_response('Device is not assigned to you', status_code=403)
    alerts = Alert.query.filter_by(device_id=device_id, acknowledged=False).all()
    for a in alerts:
        a.acknowledged = True
    db.session.commit()
    return success_response(
        data={'acknowledged_count': len(alerts)},
        message=f'{len(alerts)} alert(s) acknowledged for device {device_id}',
    )


class OfficerProfileSchema(Schema):
    phone = fields.String(validate=validate.Length(min=7, max=30))
    latitude = fields.Float()
    longitude = fields.Float()
    station_name = fields.String(validate=validate.Length(min=2, max=120))


@dashboard_police_bp.route('/profile', methods=['PATCH'])
@role_required_any('police_officer', 'admin')
def update_officer_profile():
    user = db.session.get(User, int(get_jwt_identity()))
    try:
        data = OfficerProfileSchema().load(request.get_json() or {})
    except ValidationError as err:
        return error_response('Validation error', errors=err.messages, status_code=422)
    for field in ('phone', 'latitude', 'longitude', 'station_name'):
        if field in data:
            setattr(user, field, data[field])
    db.session.commit()
    return success_response(data={'officer': user.to_dict()}, message='Officer location saved')
