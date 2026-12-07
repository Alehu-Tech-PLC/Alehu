from flask_jwt_extended import create_access_token

from app.extensions import db
from app.models.role import Role
from app.models.user import User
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


def test_parent_link_watch(client, app):
    with app.app_context():
        headers = _parent_and_officer(app)

    created = client.post(
        '/api/dashboard/parent/devices/link',
        json={'serial_number': 'ALH-BAND-200', 'child_name': 'Hana'},
        headers=headers,
    )
    assert created.status_code == 201
    assert created.get_json()['data']['device']['child_name'] == 'Hana'

    alerts = client.get('/api/dashboard/parent/alerts?per_page=50', headers=headers)
    assert alerts.status_code == 200
    assert alerts.get_json()['data']['alerts'] == []


def test_nearby_officers_for_parent(client, app):
    with app.app_context():
        headers = _parent_and_officer(app)

    nearby = client.get(
        '/api/dashboard/parent/nearby-officers?lat=9.0152&lng=38.7621',
        headers=headers,
    )
    assert nearby.status_code == 200
    officers = nearby.get_json()['data']['officers']
    assert len(officers) >= 1
    assert officers[0]['phone'] == '+251911100001'
