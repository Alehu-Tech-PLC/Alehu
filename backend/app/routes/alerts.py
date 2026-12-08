"""Safety alert routes."""
from flask import Blueprint, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from marshmallow import ValidationError

from app.schemas.alert_schema import AlertSchema, AlertCreateSchema, AlertUpdateSchema
from app.services.alert_service import AlertService
from app.extensions import db
from app.models.alert import Alert
from app.models.customer import Customer
from app.models.device import Device
from app.models.emergency_escalation import EmergencyEscalation
from app.models.user import User
from app.utils.responses import success_response, error_response

alerts_bp = Blueprint('alerts', __name__)

alert_schema = AlertSchema()
alerts_schema = AlertSchema(many=True)
alert_create_schema = AlertCreateSchema()
alert_update_schema = AlertUpdateSchema()


def _current_user() -> User:
    return db.session.get(User, int(get_jwt_identity()))


def _visible_alert_query(user: User):
    """Return only alerts the authenticated role is allowed to inspect."""
    if user.role and user.role.name == 'admin':
        return Alert.query
    if user.role and user.role.name == 'police_officer':
        device_ids = [row[0] for row in db.session.query(EmergencyEscalation.device_id).filter(
            EmergencyEscalation.assigned_officer_id == user.id,
            EmergencyEscalation.status.in_(('active', 'acknowledged')),
        ).all()]
        return Alert.query.filter(Alert.device_id.in_(device_ids)) if device_ids else Alert.query.filter(Alert.id == -1)
    customer_ids = [row[0] for row in db.session.query(Customer.id).filter(Customer.user_id == user.id).all()]
    return Alert.query.filter(db.or_(Alert.device.has(Device.user_id == user.id), Alert.customer_id.in_(customer_ids)))


def _can_access_alert(user: User, alert: Alert | None) -> bool:
    if not alert:
        return False
    return _visible_alert_query(user).filter(Alert.id == alert.id).first() is not None


def _can_access_device(user: User, device: Device) -> bool:
    if user.role and user.role.name == 'admin':
        return True
    customer_ids = [row[0] for row in db.session.query(Customer.id).filter(Customer.user_id == user.id).all()]
    return device.user_id == user.id or device.customer_id in customer_ids


@alerts_bp.route('', methods=['GET'])
@jwt_required()
def get_alerts():
    acknowledged_param = request.args.get('acknowledged')
    acknowledged = None
    if acknowledged_param is not None:
        acknowledged = acknowledged_param.lower() in ('1', 'true', 'yes')

    result = AlertService.get_all(query=_visible_alert_query(_current_user()), acknowledged=acknowledged)
    return success_response(
        data={
            'alerts': alerts_schema.dump(result['items']),
            'pagination': {
                'page': result['page'],
                'per_page': result['per_page'],
                'total': result['total'],
                'pages': result['pages'],
            },
        },
        message='Alerts retrieved successfully',
    )


@alerts_bp.route('', methods=['POST'])
@jwt_required()
def create_alert():
    json_data = request.get_json() or {}
    try:
        data = alert_create_schema.load(json_data)
        user = _current_user()
        device = db.session.get(Device, data.get('device_id')) if data.get('device_id') else None
        if device and not _can_access_device(user, device):
            return error_response('Device is not available to this account', status_code=403)
        alert = AlertService.create(data)
    except ValidationError as err:
        return error_response('Validation error', errors=err.messages, status_code=422)

    return success_response(
        data={'alert': alert_schema.dump(alert)},
        message='Alert created successfully',
        status_code=201,
    )


@alerts_bp.route('/<int:alert_id>', methods=['GET'])
@jwt_required()
def get_alert(alert_id: int):
    alert = AlertService.get_by_id(alert_id)
    if not alert or not _can_access_alert(_current_user(), alert):
        return error_response('Alert not found', status_code=404)
    return success_response(data={'alert': alert_schema.dump(alert)}, message='Alert retrieved successfully')


@alerts_bp.route('/<int:alert_id>', methods=['PUT', 'PATCH'])
@jwt_required()
def update_alert(alert_id: int):
    json_data = request.get_json() or {}
    try:
        data = alert_update_schema.load(json_data)
        existing = AlertService.get_by_id(alert_id)
        if not existing or not _can_access_alert(_current_user(), existing):
            return error_response('Alert not found', status_code=404)
        alert = AlertService.update(alert_id, data)
    except ValidationError as err:
        return error_response('Validation error', errors=err.messages, status_code=422)

    if not alert:
        return error_response('Alert not found', status_code=404)
    return success_response(data={'alert': alert_schema.dump(alert)}, message='Alert updated successfully')


@alerts_bp.route('/<int:alert_id>/acknowledge', methods=['POST'])
@jwt_required()
def acknowledge_alert(alert_id: int):
    existing = AlertService.get_by_id(alert_id)
    if not existing or not _can_access_alert(_current_user(), existing):
        return error_response('Alert not found', status_code=404)
    alert = AlertService.acknowledge(alert_id)
    return success_response(data={'alert': alert_schema.dump(alert)}, message='Alert acknowledged')


@alerts_bp.route('/<int:alert_id>', methods=['DELETE'])
@jwt_required()
def delete_alert(alert_id: int):
    existing = AlertService.get_by_id(alert_id)
    if not existing or not _can_access_alert(_current_user(), existing):
        return error_response('Alert not found', status_code=404)
    deleted = AlertService.delete(alert_id)
    return success_response(data=None, message='Alert deleted successfully')
