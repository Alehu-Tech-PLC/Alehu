from flask_jwt_extended import create_access_token

from app.extensions import db
from app.models.role import Role
from app.models.user import User
from app.models.device import Device
from app.services.geo import haversine_km


def test_haversine_bole_to_kirkos():
    km = haversine_km(8.9806, 38.7578, 9.0108, 38.7613)
    assert 2 < km < 6


def _parent_and_officer(app):
    parent_role = Role(name='parent', description='Parent')
    police_role = Role(name='police_officer', description='Officer')
    db.session.add_all([parent_role, police_role])
    db.session.flush()

    parent = User(username='sara', email='parent@alehu.com', role=parent_role, is_active=True, phone='+251912000444')
    parent.set_password('Parent123!')
    officer = User(
        username='officer_demo',
        email='officer@alehu.com',
        role=police_role,
        is_active=True,
        phone='+251911100001',
        latitude=8.9806,
        longitude=38.7578,
        station_name='Bole Police Station',
    )
    officer.set_password('Officer123!')
    db.session.add_all([parent, officer])
    db.session.commit()
    token = create_access_token(identity=str(parent.id))
    return {'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'}


def _provision_watch(serial_number: str, pairing_code: str = 'PairCode123'):
    device = Device(name='Provisioned Alehu Band', serial_number=serial_number, device_type='wearable', status='active')
    device.set_pairing_code(pairing_code)
    db.session.add(device)
    db.session.commit()


def test_parent_link_watch(client, app):
    with app.app_context():
        headers = _parent_and_officer(app)
        _provision_watch('ALH-BAND-200')

    created = client.post(
        '/api/dashboard/parent/devices/link',
        json={'serial_number': 'ALH-BAND-200', 'child_name': 'Hana', 'pairing_code': 'PairCode123'},
        headers=headers,
    )
    assert created.status_code == 201
    assert created.get_json()['data']['device']['child_name'] == 'Hana'

    alerts = client.get('/api/dashboard/parent/alerts?per_page=50', headers=headers)
    assert alerts.status_code == 200
    assert alerts.get_json()['data']['alerts'] == []


def test_parent_cannot_claim_unprovisioned_watch(client, app):
    with app.app_context():
        headers = _parent_and_officer(app)
        db.session.add(Device(name='Unprovisioned Band', serial_number='ALH-NO-CODE', device_type='wearable'))
        db.session.commit()
    response = client.post('/api/dashboard/parent/devices/link', json={
        'serial_number': 'ALH-NO-CODE', 'child_name': 'Hana',
    }, headers=headers)
    assert response.status_code == 403


def test_nearby_officers_for_parent(client, app):
    with app.app_context():
        headers = _parent_and_officer(app)
        _provision_watch('ALH-BAND-201')

    nearby = client.get(
        '/api/dashboard/parent/nearby-officers?lat=9.0152&lng=38.7621',
        headers=headers,
    )
    assert nearby.status_code == 200
    officers = nearby.get_json()['data']['officers']
    assert len(officers) >= 1
    assert officers[0]['phone'] == '+251911100001'


def test_parent_manages_children_safe_locations_and_emergency_profile(client, app):
    with app.app_context():
        headers = _parent_and_officer(app)

    child = client.post('/api/dashboard/parent/children', json={'name': 'Hana'}, headers=headers)
    assert child.status_code == 201
    child_id = child.get_json()['data']['child']['id']

    watch = client.post(
        '/api/dashboard/parent/devices/link',
        json={'serial_number': 'ALH-BAND-201', 'child_id': child_id, 'pairing_code': 'PairCode123'},
        headers=headers,
    )
    assert watch.status_code == 201
    assert watch.get_json()['data']['device']['child_id'] == child_id

    safe_location = client.post(
        '/api/dashboard/parent/safe-locations',
        json={
            'name': 'Home', 'address': 'Bole, Addis Ababa',
            'latitude': 8.98, 'longitude': 38.76, 'radius_meters': 150,
            'child_ids': [child_id],
        },
        headers=headers,
    )
    assert safe_location.status_code == 201
    assert safe_location.get_json()['data']['safe_location']['child_ids'] == [child_id]

    profile = client.patch(
        '/api/dashboard/parent/profile',
        json={
            'phone': '+251912345678',
            'emergency_contact_name': 'Tesfaye',
            'emergency_contact_phone': '+251911234567',
            'home_address': 'Bole, Addis Ababa',
        },
        headers=headers,
    )
    assert profile.status_code == 200
    assert profile.get_json()['data']['parent']['emergency_profile']['emergency_contact_name'] == 'Tesfaye'


def test_parent_cannot_assign_safe_location_to_another_parents_child(client, app):
    with app.app_context():
        headers = _parent_and_officer(app)
        _provision_watch('ALH-BAND-ESC-1')
        parent_role = Role.query.filter_by(name='parent').first()
        other_parent = User(username='other_parent', email='other@example.com', role=parent_role, is_active=True)
        other_parent.set_password('Parent123!')
        db.session.add(other_parent)
        db.session.commit()
        from app.models.child import Child
        other_child = Child(parent_id=other_parent.id, name='Not Mine')
        db.session.add(other_child)
        db.session.commit()
        other_child_id = other_child.id

    response = client.post(
        '/api/dashboard/parent/safe-locations',
        json={'name': 'School', 'latitude': 9.01, 'longitude': 38.75, 'child_ids': [other_child_id]},
        headers=headers,
    )
    assert response.status_code == 403


def test_police_assignment_requires_two_distinct_sensor_types(client, app):
    with app.app_context():
        headers = _parent_and_officer(app)

    link = client.post(
        '/api/dashboard/parent/devices/link',
        json={'serial_number': 'ALH-BAND-ESC-1', 'child_name': 'Hana', 'pairing_code': 'PairCode123'},
        headers=headers,
    )
    assert link.status_code == 201

    first = client.post('/api/ingest/telemetry', json={
        'serial_number': 'ALH-BAND-ESC-1', 'alert_type': 'fall', 'severity': 'warning',
    }, headers=headers)
    assert first.status_code == 200
    assert 'escalation' not in first.get_json()['data']

    repeated = client.post('/api/ingest/telemetry', json={
        'serial_number': 'ALH-BAND-ESC-1', 'alert_type': 'fall', 'severity': 'warning',
    }, headers=headers)
    assert repeated.status_code == 200
    assert 'escalation' not in repeated.get_json()['data']

    second_sensor = client.post('/api/ingest/telemetry', json={
        'serial_number': 'ALH-BAND-ESC-1', 'alert_type': 'sos', 'severity': 'critical',
        'last_latitude': 9.0152, 'last_longitude': 38.7621,
    }, headers=headers)
    assert second_sensor.status_code == 200
    escalation = second_sensor.get_json()['data']['escalation']
    assert escalation['sensor_types'] == ['fall', 'sos']
    assert escalation['assigned_officer_id'] is not None


def test_parent_cannot_read_another_households_alert(client, app):
    with app.app_context():
        headers = _parent_and_officer(app)
        _provision_watch('ALH-GEOFENCE-1')
        parent_role = Role.query.filter_by(name='parent').first()
        other = User(username='second_parent', email='second@example.com', role=parent_role, is_active=True)
        other.set_password('Parent123!')
        db.session.add(other)
        db.session.flush()
        household = Customer(name='Other household', email='other-household@example.com', user_id=other.id)
        db.session.add(household)
        db.session.flush()
        device = Device(name='Other watch', serial_number='ALH-PRIVATE-1', customer_id=household.id, user_id=other.id)
        db.session.add(device)
        db.session.flush()
        from app.models.alert import Alert
        alert = Alert(alert_type='sos', severity='critical', message='Private event', device_id=device.id, customer_id=household.id)
        db.session.add(alert)
        db.session.commit()
        alert_id = alert.id

    response = client.get(f'/api/alerts/{alert_id}', headers=headers)
    assert response.status_code == 404


def test_safe_zone_alerts_only_on_real_location_transition(client, app):
    with app.app_context():
        headers = _parent_and_officer(app)
    child = client.post('/api/dashboard/parent/children', json={'name': 'Hana'}, headers=headers).get_json()['data']['child']
    client.post('/api/dashboard/parent/devices/link', json={'serial_number': 'ALH-GEOFENCE-1', 'child_id': child['id'], 'pairing_code': 'PairCode123'}, headers=headers)
    location = client.post('/api/dashboard/parent/safe-locations', json={
        'name': 'Home', 'latitude': 9.0, 'longitude': 38.0, 'radius_meters': 100, 'child_ids': [child['id']],
    }, headers=headers)
    assert location.status_code == 201

    first_fix = client.post('/api/ingest/telemetry', json={'serial_number': 'ALH-GEOFENCE-1', 'last_latitude': 9.0, 'last_longitude': 38.0}, headers=headers)
    assert first_fix.status_code == 200
    assert 'geofence_alert' not in first_fix.get_json()['data']

    leave_zone = client.post('/api/ingest/telemetry', json={'serial_number': 'ALH-GEOFENCE-1', 'last_latitude': 9.01, 'last_longitude': 38.01}, headers=headers)
    assert leave_zone.status_code == 200
    geofence = leave_zone.get_json()['data']['geofence_alert']
    assert geofence['alert_type'] == 'geofence'
    assert geofence['severity'] == 'warning'
