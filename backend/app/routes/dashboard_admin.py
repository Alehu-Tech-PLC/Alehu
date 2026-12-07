"""Alehu admin dashboard — full system overview with user management stats."""
from datetime import datetime, timezone
from flask import Blueprint, request
from flask_jwt_extended import get_jwt_identity

from app.extensions import db
from app.models.alert import Alert
from app.models.customer import Customer
from app.models.device import Device
from app.models.emergency_escalation import EmergencyEscalation
from app.models.role import Role
from app.models.user import User
from app.services.escalation_service import assign_officer
from app.utils.decorators import role_required
from app.utils.responses import success_response, error_response

dashboard_admin_bp = Blueprint('dashboard_admin', __name__)


@dashboard_admin_bp.route('/police-officers', methods=['GET'])
@role_required('admin')
def list_eligible_police_officers():
    """Dispatch roster for manual reassignment; does not imply live GPS tracking."""
    officers = (User.query.join(Role).filter(
        Role.name == 'police_officer', User.is_active.is_(True),
    ).order_by(User.station_name.asc().nulls_last(), User.username.asc()).all())
    return success_response(data={'officers': [
        {'id': officer.id, 'username': officer.username, 'phone': officer.phone,
         'station_name': officer.station_name, 'latitude': officer.latitude, 'longitude': officer.longitude}
        for officer in officers
    ]}, message='Eligible police officers retrieved')


@dashboard_admin_bp.route('/escalations/<int:escalation_id>/reassign', methods=['POST'])
@role_required('admin')
def reassign_escalation(escalation_id: int):
    """Transfer an active emergency while keeping its original assignment history."""
    escalation = db.session.get(EmergencyEscalation, escalation_id)
    if not escalation or escalation.status not in ('active', 'acknowledged'):
        return error_response('Active escalation not found', status_code=404)
    data = request.get_json() or {}
    officer_id = data.get('officer_id')
    reason = (data.get('reason') or '').strip()
    if not isinstance(officer_id, int) or not reason:
        return error_response('officer_id and reassignment reason are required', status_code=422)
    officer = (User.query.join(Role).filter(User.id == officer_id, User.is_active.is_(True), Role.name == 'police_officer').first())
    if not officer:
        return error_response('Eligible police officer not found', status_code=422)
    if officer.id == escalation.assigned_officer_id:
        return error_response('Emergency is already assigned to this officer', status_code=409)
    assign_officer(escalation, officer.id, assigned_by_user_id=int(get_jwt_identity()), reason=reason)
    escalation.status = 'active'
    db.session.commit()
    return success_response(data={'escalation': escalation.to_dict()}, message='Emergency reassigned and remains active')


@dashboard_admin_bp.route('/summary', methods=['GET'])
@role_required('admin')
def admin_summary():
    """Full system-wide statistics for Alehu administrators."""
    total_users    = User.query.count()
    active_users   = User.query.filter_by(is_active=True).count()
    total_devices  = Device.query.count()
    online_devices = Device.query.filter_by(status='active').count()
    total_customers = Customer.query.count()
    open_alerts    = Alert.query.filter_by(acknowledged=False).count()
    critical_alerts = Alert.query.filter_by(acknowledged=False, severity='critical').count()
    total_alerts   = Alert.query.count()
    active_escalations = EmergencyEscalation.query.filter(EmergencyEscalation.status.in_(('active', 'acknowledged'))).count()
    overdue_escalations = EmergencyEscalation.query.filter(
        EmergencyEscalation.status == 'active',
        EmergencyEscalation.response_deadline_at.isnot(None),
        EmergencyEscalation.response_deadline_at < datetime.now(timezone.utc),
    ).count()

    # Role distribution
    roles = Role.query.all()
    role_distribution = {
        r.name: User.query.filter_by(role_id=r.id).count()
        for r in roles
    }

    # Recent 10 alerts
    recent_alerts = (
        Alert.query
        .order_by(Alert.created_at.desc())
        .limit(10)
        .all()
    )

    # Devices with low battery (≤ 20%)
    low_battery_devices = (
        Device.query
        .filter(Device.battery_level <= 20)
        .order_by(Device.battery_level.asc())
        .all()
    )

    # Most recently seen devices
    recent_devices = (
        Device.query
        .order_by(Device.last_seen.desc().nulls_last())
        .limit(8)
        .all()
    )

    return success_response(
        data={
            'counts': {
                'total_users': total_users,
                'active_users': active_users,
                'total_devices': total_devices,
                'online_devices': online_devices,
                'total_customers': total_customers,
                'open_alerts': open_alerts,
                'critical_alerts': critical_alerts,
                'total_alerts': total_alerts,
                'active_escalations': active_escalations,
                'overdue_escalations': overdue_escalations,
            },
            'role_distribution': role_distribution,
            'recent_alerts': [a.to_dict() for a in recent_alerts],
            'low_battery_devices': [d.to_dict() for d in low_battery_devices],
            'recent_devices': [d.to_dict() for d in recent_devices],
        },
        message='Admin dashboard summary',
    )


@dashboard_admin_bp.route('/users', methods=['GET'])
@role_required('admin')
def list_users():
    """Paginated list of all system users with role info."""
    page     = request.args.get('page', 1, type=int)
    per_page = min(request.args.get('per_page', 20, type=int), 100)
    search   = request.args.get('search', '').strip()

    q = User.query
    if search:
        q = q.filter(
            (User.username.ilike(f'%{search}%')) | (User.email.ilike(f'%{search}%'))
        )

    total = q.count()
    users = q.order_by(User.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()

    return success_response(
        data={
            'users': [u.to_dict() for u in users],
            'pagination': {'page': page, 'per_page': per_page, 'total': total},
        },
        message='User list retrieved',
    )


@dashboard_admin_bp.route('/users/<int:user_id>/toggle-active', methods=['POST'])
@role_required('admin')
def toggle_user_active(user_id: int):
    """Activate or deactivate a user account."""
    user = db.session.get(User, user_id)
    if not user:
        return error_response('User not found', status_code=404)

    user.is_active = not user.is_active
    db.session.commit()

    return success_response(
        data={'user': user.to_dict()},
        message=f"User {'activated' if user.is_active else 'deactivated'}",
    )
