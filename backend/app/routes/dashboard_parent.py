"""Parent dashboard — own children, extra watch linking, nearby officers."""
from flask import Blueprint, request
from flask_jwt_extended import get_jwt_identity
from marshmallow import Schema, ValidationError, fields, validate

from app.extensions import db
from app.models.alert import Alert
from app.models.customer import Customer
from app.models.device import Device
from app.models.user import User
from app.schemas.alert_schema import AlertSchema
from app.schemas.device_schema import DeviceSchema
from app.services.geo import nearest_officers
from app.utils.decorators import role_required
from app.utils.pagination import paginate_query
from app.utils.responses import error_response, success_response

dashboard_parent_bp = Blueprint('dashboard_parent', __name__)
device_schema = DeviceSchema()
alerts_schema = AlertSchema(many=True)


class LinkWatchSchema(Schema):
    serial_number = fields.String(required=True, validate=validate.Length(min=3, max=120))
    child_name = fields.String(validate=validate.Length(min=1, max=120), load_default=None)
    name = fields.String(validate=validate.Length(min=1, max=120), load_default=None)


class ParentProfileSchema(Schema):
    phone = fields.String(validate=validate.Length(min=7, max=30), load_default=None)


def _current_parent() -> User:
    return db.session.get(User, int(get_jwt_identity()))


def _parent_devices(user: User) -> list[Device]:
    customers = Customer.query.filter_by(user_id=user.id).all()
    customer_ids = [c.id for c in customers]
    query = Device.query
    if customer_ids:
        query = query.filter(
            db.or_(Device.customer_id.in_(customer_ids), Device.user_id == user.id)
        )
    else:
        query = query.filter_by(user_id=user.id)
    return query.order_by(Device.id.asc()).all()


def _ensure_household(user: User) -> Customer:
    household = Customer.query.filter_by(user_id=user.id).first()
    if household:
        return household
    email = user.email
    if Customer.query.filter_by(email=email).first():
        email = f'household-{user.id}@alehu.local'
    household = Customer(
        name=f'{user.username} household',
        email=email,
        phone=user.phone,
        user_id=user.id,
    )
    db.session.add(household)
    db.session.flush()
    return household


@dashboard_parent_bp.route('/summary', methods=['GET'])
@role_required('parent')
def parent_summary():
    user = _current_parent()
    devices = _parent_devices(user)
    device_ids = [d.id for d in devices]

    open_alerts = (
        Alert.query
        .filter(Alert.device_id.in_(device_ids), Alert.acknowledged.is_(False))
        .order_by(Alert.created_at.desc())
        .limit(10)
        .all()
    ) if device_ids else []

    critical_count = (
        Alert.query
        .filter(
            Alert.device_id.in_(device_ids),
            Alert.acknowledged.is_(False),
            Alert.severity == 'critical',
        )
        .count()
    ) if device_ids else 0

    open_count = (
        Alert.query
        .filter(Alert.device_id.in_(device_ids), Alert.acknowledged.is_(False))
        .count()
    ) if device_ids else 0

    devices_online = sum(1 for d in devices if d.status == 'active')

    located = [d for d in devices if d.last_latitude is not None and d.last_longitude is not None]
    nearby = []
    if located:
        nearby = nearest_officers(located[0].last_latitude, located[0].last_longitude, limit=3)

    return success_response(
        data={
            'counts': {
                'children': len(devices),
                'devices_online': devices_online,
                'open_alerts': open_count,
                'critical_alerts': critical_count,
            },
            'parent': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'phone': user.phone,
            },
            'devices': [d.to_dict() for d in devices],
            'recent_alerts': [a.to_dict() for a in open_alerts],
            'nearby_officers': nearby,
        },
        message='Parent dashboard summary',
    )


@dashboard_parent_bp.route('/alerts', methods=['GET'])
@role_required('parent')
def parent_alerts():
    user = _current_parent()
    devices = _parent_devices(user)
    device_ids = [d.id for d in devices]
    device_id = request.args.get('device_id', type=int)

    if not device_ids:
        return success_response(
            data={'alerts': [], 'pagination': {'page': 1, 'per_page': 50, 'total': 0, 'pages': 0}},
            message='Alerts retrieved successfully',
        )

    query = Alert.query.filter(Alert.device_id.in_(device_ids)).order_by(Alert.created_at.desc())
    if device_id:
        if device_id not in device_ids:
            return error_response('Device is not linked to this parent', status_code=403)
        query = query.filter_by(device_id=device_id)

    acknowledged_param = request.args.get('acknowledged')
    if acknowledged_param is not None:
        query = query.filter_by(acknowledged=acknowledged_param.lower() in ('1', 'true', 'yes'))

    result = paginate_query(query)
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


@dashboard_parent_bp.route('/devices/link', methods=['POST'])
@role_required('parent')
def link_watch():
    user = _current_parent()
    try:
        data = LinkWatchSchema().load(request.get_json() or {})
    except ValidationError as err:
        return error_response('Validation error', errors=err.messages, status_code=422)

    serial = data['serial_number'].strip().upper()
    child_name = (data.get('child_name') or '').strip() or None
    display_name = (data.get('name') or '').strip() or (
        f'Alehu Band — {child_name}' if child_name else f'Alehu Band {serial[-4:]}'
    )
    household = _ensure_household(user)
    device = Device.query.filter_by(serial_number=serial).first()

    if device:
        owned_by_other = (
            device.user_id not in (None, user.id)
            and (not device.customer or device.customer.user_id != user.id)
        )
        if owned_by_other:
            return error_response('This watch is already linked to another household', status_code=409)
        device.user_id = user.id
        device.customer_id = household.id
        if child_name:
            device.child_name = child_name
        if display_name:
            device.name = display_name
        message = 'Watch linked to your household'
    else:
        device = Device(
            name=display_name,
            child_name=child_name,
            serial_number=serial,
            device_type='wearable',
            status='active',
            customer_id=household.id,
            user_id=user.id,
        )
        db.session.add(device)
        message = 'Watch registered and linked'

    db.session.commit()
    return success_response(
        data={'device': device_schema.dump(device)},
        message=message,
        status_code=201,
    )


@dashboard_parent_bp.route('/nearby-officers', methods=['GET'])
@role_required('parent')
def parent_nearby_officers():
    user = _current_parent()
    devices = _parent_devices(user)
    lat = request.args.get('lat', type=float)
    lng = request.args.get('lng', type=float)
    if lat is None or lng is None:
        located = [d for d in devices if d.last_latitude is not None and d.last_longitude is not None]
        if not located:
            return success_response(data={'officers': []}, message='No GPS yet')
        lat, lng = located[0].last_latitude, located[0].last_longitude
    return success_response(
        data={'officers': nearest_officers(lat, lng, limit=5), 'origin': {'latitude': lat, 'longitude': lng}},
        message='Nearest officers',
    )


@dashboard_parent_bp.route('/profile', methods=['PATCH'])
@role_required('parent')
def update_parent_profile():
    user = _current_parent()
    try:
        data = ParentProfileSchema().load(request.get_json() or {})
    except ValidationError as err:
        return error_response('Validation error', errors=err.messages, status_code=422)
    if data.get('phone'):
        user.phone = data['phone'].strip()
        household = Customer.query.filter_by(user_id=user.id).first()
        if household:
            household.phone = user.phone
    db.session.commit()
    return success_response(
        data={'parent': {'id': user.id, 'phone': user.phone, 'email': user.email, 'username': user.username}},
        message='Profile updated',
    )
