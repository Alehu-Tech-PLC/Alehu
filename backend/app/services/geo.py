"""Haversine distance and nearest-officer helpers."""
from math import asin, cos, radians, sin, sqrt

from app.models.role import Role
from app.models.user import User


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    phi1, phi2 = radians(lat1), radians(lat2)
    dphi = radians(lat2 - lat1)
    dlambda = radians(lon2 - lon1)
    a = sin(dphi / 2) ** 2 + cos(phi1) * cos(phi2) * sin(dlambda / 2) ** 2
    return 2 * r * asin(sqrt(a))


def officer_public(user: User, distance_km: float | None = None) -> dict:
    payload = {
        'id': user.id,
        'username': user.username,
        'phone': user.phone,
        'station_name': user.station_name,
        'latitude': user.latitude,
        'longitude': user.longitude,
    }
    if distance_km is not None:
        payload['distance_km'] = round(distance_km, 2)
    return payload


def active_officers_with_location():
    return (
        User.query.join(Role)
        .filter(
            Role.name == 'police_officer',
            User.is_active.is_(True),
            User.latitude.isnot(None),
            User.longitude.isnot(None),
        )
        .all()
    )


def nearest_officers(lat: float, lng: float, limit: int = 3) -> list[dict]:
    ranked = []
    for officer in active_officers_with_location():
        km = haversine_km(lat, lng, officer.latitude, officer.longitude)
        ranked.append((km, officer))
    ranked.sort(key=lambda item: item[0])
    return [officer_public(officer, km) for km, officer in ranked[:limit]]


def nearest_officer(lat: float, lng: float) -> tuple[User, float] | None:
    ranked = nearest_officers(lat, lng, limit=1)
    if not ranked:
        return None
    from app.extensions import db

    officer = db.session.get(User, ranked[0]['id'])
    if not officer:
        return None
    return officer, ranked[0]['distance_km']
