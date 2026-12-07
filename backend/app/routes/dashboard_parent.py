"""Parent dashboard — own children, extra watch linking, nearby officers."""
from flask import Blueprint, request
from flask_jwt_extended import get_jwt_identity
from marshmallow import Schema, ValidationError, fields, validate

from app.extensions import db
from app.models.alert import Alert
from app.models.child import Child
from app.models.customer import Customer
from app.models.device import Device
from app.models.parent_profile import ParentProfile
from app.models.safe_location import SafeLocation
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
    child_id = fields.Integer(load_default=None)
    pairing_code = fields.String(validate=validate.Length(min=8, max=120), load_default=None)


class WatchAssignmentSchema(Schema):
    child_id = fields.Integer(allow_none=True, required=True)


class ParentProfileSchema(Schema):
    phone = fields.String(validate=validate.Regexp(r'^(?:\+251|0)9\d{8}$'), load_default=None)
    emergency_contact_name = fields.String(validate=validate.Length(min=2, max=120), allow_none=True)
    emergency_contact_phone = fields.String(validate=validate.Regexp(r'^(?:\+251|0)9\d{8}$'), allow_none=True)
    home_address = fields.String(validate=validate.Length(max=1000), allow_none=True)
    home_latitude = fields.Float(validate=validate.Range(min=-90, max=90), allow_none=True)
    home_longitude = fields.Float(validate=validate.Range(min=-180, max=180), allow_none=True)


class ChildSchema(Schema):
    name = fields.String(required=True, validate=validate.Length(min=1, max=120))
    date_of_birth = fields.Date(allow_none=True)
    notes = fields.String(validate=validate.Length(max=2000), allow_none=True)


class SafeLocationSchema(Schema):
    name = fields.String(required=True, validate=validate.Length(min=1, max=120))
    address = fields.String(validate=validate.Length(max=1000), allow_none=True)
    latitude = fields.Float(required=True, validate=validate.Range(min=-90, max=90))
    longitude = fields.Float(required=True, validate=validate.Range(min=-180, max=180))
    radius_meters = fields.Integer(validate=validate.Range(min=25, max=5000), load_default=100)
    child_ids = fields.List(fields.Integer(), load_default=list)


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


def _owned_children(user: User, child_ids: list[int]) -> list[Child] | None:
    if not child_ids:
        return []
    children = Child.query.filter(Child.parent_id == user.id, Child.id.in_(set(child_ids))).all()
    return children if len(children) == len(set(child_ids)) else None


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
                'children': user.children.count(),
                'devices_online': devices_online,
                'open_alerts': open_count,
                'critical_alerts': critical_count,
            },
            'parent': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'phone': user.phone,
                'emergency_profile': user.parent_profile.to_dict() if user.parent_profile else None,
            },
            'devices': [d.to_dict() for d in devices],
            'children': [
                {**child.to_dict(), 'devices': [device.to_dict() for device in child.devices.order_by(Device.id).all()]}
                for child in user.children.order_by(Child.id).all()
            ],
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
    child_id = data.get('child_id')
    child = None
    if child_id is not None:
        child = Child.query.filter_by(id=child_id, parent_id=user.id).first()
        if not child:
            return error_response('Child is not managed by this parent', status_code=403)
        child_name = child.name
    display_name = (data.get('name') or '').strip() or (
        f'Alehu Band — {child_name}' if child_name else f'Alehu Band {serial[-4:]}'
    )


@dashboard_parent_bp.route('/devices/<int:device_id>/child', methods=['PATCH'])
@role_required('parent')
def assign_watch_to_child(device_id: int):
    """Move a household watch between its own child profiles or unlink it from a child."""
    user = _current_parent()
    device = next((item for item in _parent_devices(user) if item.id == device_id), None)
    if not device:
        return error_response('Watch not found', status_code=404)
    try:
        payload = WatchAssignmentSchema().load(request.get_json() or {})
    except ValidationError as err:
        return error_response('Validation error', errors=err.messages, status_code=422)
    child_id = payload['child_id']
    if child_id is None:
        device.child_id = None
        device.child_name = None
    else:
        child = Child.query.filter_by(id=child_id, parent_id=user.id).first()
        if not child:
            return error_response('Child is not managed by this parent', status_code=403)
        device.child_id = child.id
        device.child_name = child.name
    db.session.commit()
    return success_response(data={'device': device_schema.dump(device)}, message='Watch assignment updated')
    household = _ensure_household(user)
    device = Device.query.filter_by(serial_number=serial).first()

    if device:
        owned_by_other = (
            device.user_id not in (None, user.id)
            and (not device.customer or device.customer.user_id != user.id)
        )
        if owned_by_other:
            return error_response('This watch is already linked to another household', status_code=409)
        if device.user_id is None and not device.check_pairing_code(data.get('pairing_code') or ''):
            return error_response('A valid one-time pairing code is required to link this watch', status_code=403)
        if device.user_id is None:
            device.pairing_code_hash = None
        device.user_id = user.id
        device.customer_id = household.id
        if child_name:
            device.child_name = child_name
        if child:
            device.child_id = child.id
        if display_name:
            device.name = display_name
        message = 'Watch linked to your household'
    else:
        return error_response('Watch serial number was not provisioned by ALEHU', status_code=404)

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
    profile_fields = ('emergency_contact_name', 'emergency_contact_phone', 'home_address', 'home_latitude', 'home_longitude')
    if any(field in data for field in profile_fields):
        profile = user.parent_profile or ParentProfile(user=user)
        for field in profile_fields:
            if field in data:
                setattr(profile, field, data[field].strip() if isinstance(data[field], str) else data[field])
        db.session.add(profile)
    db.session.commit()
    return success_response(
        data={'parent': {'id': user.id, 'phone': user.phone, 'email': user.email, 'username': user.username,
                         'emergency_profile': user.parent_profile.to_dict() if user.parent_profile else None}},
        message='Profile updated',
    )


@dashboard_parent_bp.route('/children', methods=['GET'])
@role_required('parent')
def get_children():
    user = _current_parent()
    children = user.children.order_by(Child.id).all()
    return success_response(
        data={'children': [{**child.to_dict(), 'devices': [device.to_dict() for device in child.devices.order_by(Device.id).all()]} for child in children]},
        message='Children retrieved successfully',
    )


@dashboard_parent_bp.route('/children', methods=['POST'])
@role_required('parent')
def create_child():
    try:
        data = ChildSchema().load(request.get_json() or {})
    except ValidationError as err:
        return error_response('Validation error', errors=err.messages, status_code=422)
    child = Child(parent_id=_current_parent().id, **data)
    db.session.add(child)
    db.session.commit()
    return success_response(data={'child': child.to_dict()}, message='Child added successfully', status_code=201)


@dashboard_parent_bp.route('/children/<int:child_id>', methods=['PATCH'])
@role_required('parent')
def update_child(child_id: int):
    child = Child.query.filter_by(id=child_id, parent_id=_current_parent().id).first()
    if not child:
        return error_response('Child not found', status_code=404)
    try:
        data = ChildSchema(partial=True).load(request.get_json() or {})
    except ValidationError as err:
        return error_response('Validation error', errors=err.messages, status_code=422)
    for field, value in data.items():
        setattr(child, field, value)
    db.session.commit()
    return success_response(data={'child': child.to_dict()}, message='Child updated successfully')


@dashboard_parent_bp.route('/children/<int:child_id>', methods=['DELETE'])
@role_required('parent')
def delete_child(child_id: int):
    child = Child.query.filter_by(id=child_id, parent_id=_current_parent().id).first()
    if not child:
        return error_response('Child not found', status_code=404)
    if child.devices.count():
        return error_response('Unlink or reassign this child\'s watches before deleting the profile', status_code=409)
    db.session.delete(child)
    db.session.commit()
    return success_response(data=None, message='Child deleted successfully')


@dashboard_parent_bp.route('/safe-locations', methods=['GET'])
@role_required('parent')
def get_safe_locations():
    locations = SafeLocation.query.filter_by(parent_id=_current_parent().id).order_by(SafeLocation.name).all()
    return success_response(data={'safe_locations': [location.to_dict() for location in locations]}, message='Safe locations retrieved successfully')


def _location_payload(data: dict, user: User):
    children = _owned_children(user, data.pop('child_ids', []))
    if children is None:
        return None, error_response('One or more children are not managed by this parent', status_code=403)
    return children, None


@dashboard_parent_bp.route('/safe-locations', methods=['POST'])
@role_required('parent')
def create_safe_location():
    user = _current_parent()
    try:
        data = SafeLocationSchema().load(request.get_json() or {})
    except ValidationError as err:
        return error_response('Validation error', errors=err.messages, status_code=422)
    children, error = _location_payload(data, user)
    if error:
        return error
    location = SafeLocation(parent_id=user.id, children=children, **data)
    db.session.add(location)
    db.session.commit()
    return success_response(data={'safe_location': location.to_dict()}, message='Safe location saved successfully', status_code=201)


@dashboard_parent_bp.route('/safe-locations/<int:location_id>', methods=['PATCH'])
@role_required('parent')
def update_safe_location(location_id: int):
    user = _current_parent()
    location = SafeLocation.query.filter_by(id=location_id, parent_id=user.id).first()
    if not location:
        return error_response('Safe location not found', status_code=404)
    try:
        data = SafeLocationSchema(partial=True).load(request.get_json() or {})
    except ValidationError as err:
        return error_response('Validation error', errors=err.messages, status_code=422)
    if 'child_ids' in data:
        children, error = _location_payload(data, user)
        if error:
            return error
        location.children = children
    for field, value in data.items():
        setattr(location, field, value)
    db.session.commit()
    return success_response(data={'safe_location': location.to_dict()}, message='Safe location updated successfully')


@dashboard_parent_bp.route('/safe-locations/<int:location_id>', methods=['DELETE'])
@role_required('parent')
def delete_safe_location(location_id: int):
    location = SafeLocation.query.filter_by(id=location_id, parent_id=_current_parent().id).first()
    if not location:
        return error_response('Safe location not found', status_code=404)
    db.session.delete(location)
    db.session.commit()
    return success_response(data=None, message='Safe location deleted successfully')
