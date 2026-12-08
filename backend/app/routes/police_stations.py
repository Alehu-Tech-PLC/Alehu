"""Police station CRUD + nearest-station finder."""
from flask import Blueprint, request
from flask_jwt_extended import jwt_required

from app.extensions import db
from app.models.police_station import PoliceStation
from app.utils.decorators import role_required
from app.utils.responses import success_response, error_response

police_stations_bp = Blueprint('police_stations', __name__)


@police_stations_bp.route('', methods=['GET'])
@jwt_required()
def list_stations():
    stations = PoliceStation.query.filter_by(is_active=True).order_by(PoliceStation.name).all()
    return success_response(
        data={'stations': [s.to_dict() for s in stations]},
        message='Police stations retrieved',
    )


@police_stations_bp.route('/nearest', methods=['GET'])
@jwt_required()
def nearest_station():
    """
    GET /api/police-stations/nearest?lat=9.0054&lon=38.7636
    Returns the closest active station to the given coordinates.
    """
    lat = request.args.get('lat', type=float)
    lon = request.args.get('lon', type=float)
    if lat is None or lon is None:
        return error_response('lat and lon query params are required', status_code=400)

    station, dist_km = PoliceStation.nearest_with_distance(lat, lon)
    if not station:
        return error_response('No police stations registered yet', status_code=404)

    data = station.to_dict()
    data['distance_km'] = dist_km
    data['maps_url'] = f'https://www.google.com/maps?q={station.latitude},{station.longitude}'
    return success_response(data={'station': data}, message='Nearest station found')


@police_stations_bp.route('/<int:station_id>', methods=['GET'])
@jwt_required()
def get_station(station_id: int):
    s = db.session.get(PoliceStation, station_id)
    if not s:
        return error_response('Station not found', status_code=404)
    return success_response(data={'station': s.to_dict()}, message='Station retrieved')


@police_stations_bp.route('', methods=['POST'])
@role_required('admin')
def create_station():
    data = request.get_json() or {}
    if not data.get('name') or data.get('latitude') is None or data.get('longitude') is None:
        return error_response('name, latitude and longitude are required', status_code=422)
    s = PoliceStation(
        name=data['name'],
        district=data.get('district'),
        phone=data.get('phone'),
        latitude=float(data['latitude']),
        longitude=float(data['longitude']),
    )
    db.session.add(s)
    db.session.commit()
    return success_response(data={'station': s.to_dict()}, message='Station created', status_code=201)


@police_stations_bp.route('/<int:station_id>', methods=['PUT', 'PATCH'])
@role_required('admin')
def update_station(station_id: int):
    s = db.session.get(PoliceStation, station_id)
    if not s:
        return error_response('Station not found', status_code=404)
    data = request.get_json() or {}
    for field in ('name', 'district', 'phone', 'latitude', 'longitude', 'is_active'):
        if field in data:
            setattr(s, field, data[field])
    db.session.commit()
    return success_response(data={'station': s.to_dict()}, message='Station updated')


@police_stations_bp.route('/<int:station_id>', methods=['DELETE'])
@role_required('admin')
def delete_station(station_id: int):
    s = db.session.get(PoliceStation, station_id)
    if not s:
        return error_response('Station not found', status_code=404)
    s.is_active = False   # soft delete
    db.session.commit()
    return success_response(data=None, message='Station deactivated')
