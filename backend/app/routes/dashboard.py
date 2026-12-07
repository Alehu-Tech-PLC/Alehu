"""Guardian operations summary for the web dashboard."""
from datetime import datetime, timezone, timedelta
from flask import Blueprint
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.extensions import db
from app.models.alert import Alert
from app.models.customer import Customer
from app.models.device import Device
from app.utils.responses import success_response

dashboard_bp = Blueprint('dashboard', __name__)


def _device_health_score(device: Device, open_alert_count: int) -> dict:
    """
    Compute a 0–100 health score for a device.
    Components:
      - Battery level:   40 pts  (40 × battery/100)
      - Recency:         40 pts  (40 if seen < 5 min, scales to 0 at 24 h)
      - Alert penalty:  -10 pts per open critical alert (min 0)
    Returns { score, grade, label }
    """
    score = 0

    # Battery contribution
    if device.battery_level is not None:
        score += 40 * (device.battery_level / 100)

    # Recency contribution
    if device.last_seen:
        last_seen = device.last_seen
        if last_seen.tzinfo is None:
            last_seen = last_seen.replace(tzinfo=timezone.utc)
        age_seconds = (datetime.now(timezone.utc) - last_seen).total_seconds()
        age_hours   = age_seconds / 3600
        recency_pts = max(0, 40 * (1 - age_hours / 24))
        score += recency_pts
    # If never seen, add 20 (new device)
    else:
        score += 20

    # Status bonus
    if device.status == 'active':
        score += 20
    elif device.status == 'inactive':
        score += 5

    # Alert penalty
    score -= open_alert_count * 10
    score = max(0, min(100, round(score)))

    if score >= 80:
        grade, label = 'A', 'Excellent'
    elif score >= 60:
        grade, label = 'B', 'Good'
    elif score >= 40:
        grade, label = 'C', 'Fair'
    elif score >= 20:
        grade, label = 'D', 'Poor'
    else:
        grade, label = 'F', 'Critical'

    return {'score': score, 'grade': grade, 'label': label}


@dashboard_bp.route('/summary', methods=['GET'])
@jwt_required()
def summary():
    devices = Device.query.all()
    alerts  = Alert.query.order_by(Alert.created_at.desc()).limit(8).all()
    online  = sum(1 for d in devices if d.status == 'active')
    critical = Alert.query.filter_by(acknowledged=False, severity='critical').count()

    # Compute health scores
    devices_with_health = []
    for device in devices:
        open_alerts = Alert.query.filter_by(
            device_id=device.id, acknowledged=False, severity='critical'
        ).count()
        health = _device_health_score(device, open_alerts)
        d = device.to_dict()
        d['health'] = health
        devices_with_health.append(d)

    # Fleet average health
    scores = [d['health']['score'] for d in devices_with_health]
    fleet_health = round(sum(scores) / len(scores)) if scores else 0

    return success_response(
        data={
            'counts': {
                'devices':         len(devices),
                'customers':       Customer.query.count(),
                'alerts_open':     Alert.query.filter_by(acknowledged=False).count(),
                'alerts_critical': critical,
                'devices_online':  online,
                'fleet_health':    fleet_health,
            },
            'devices':        devices_with_health,
            'recent_alerts':  [alert.to_dict() for alert in alerts],
        },
        message='Dashboard summary retrieved',
    )


@dashboard_bp.route('/notifications', methods=['GET'])
@jwt_required()
def notifications():
    """Lightweight endpoint for polling — returns counts only. Used for notification badges."""
    critical = Alert.query.filter_by(acknowledged=False, severity='critical').count()
    open_    = Alert.query.filter_by(acknowledged=False).count()
    sos      = Alert.query.filter_by(acknowledged=False, alert_type='sos').count()

    # Recent (last 2 min) — for real-time pulse
    cutoff  = datetime.now(timezone.utc) - timedelta(minutes=2)
    recent  = Alert.query.filter(
        Alert.acknowledged == False,  # noqa: E712
        Alert.created_at >= cutoff,
    ).count()

    return success_response(
        data={
            'critical': critical,
            'open':     open_,
            'sos':      sos,
            'recent':   recent,
            'has_new':  recent > 0,
        },
        message='Notification counts',
    )


@dashboard_bp.route('/health-scores', methods=['GET'])
@jwt_required()
def health_scores():
    """Return health scores for all devices."""
    devices = Device.query.all()
    result  = []
    for device in devices:
        open_alerts = Alert.query.filter_by(
            device_id=device.id, acknowledged=False, severity='critical'
        ).count()
        health = _device_health_score(device, open_alerts)
        result.append({
            'device_id':     device.id,
            'device_name':   device.name,
            'serial_number': device.serial_number,
            'status':        device.status,
            'battery_level': device.battery_level,
            'last_seen':     device.last_seen.isoformat() if device.last_seen else None,
            'health':        health,
        })

    result.sort(key=lambda x: x['health']['score'])
    fleet_avg = round(sum(r['health']['score'] for r in result) / len(result)) if result else 0

    return success_response(
        data={'devices': result, 'fleet_average': fleet_avg},
        message='Device health scores',
    )
