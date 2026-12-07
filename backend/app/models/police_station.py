"""Police station model — stores Addis Ababa police sub-city stations."""
import math
from datetime import datetime, timezone
from app.extensions import db


class PoliceStation(db.Model):
    __tablename__ = 'police_stations'

    id          = db.Column(db.Integer, primary_key=True)
    name        = db.Column(db.String(200), nullable=False)
    district    = db.Column(db.String(100), nullable=True)   # sub-city / woreda
    phone       = db.Column(db.String(30),  nullable=True)
    latitude    = db.Column(db.Float,       nullable=False)
    longitude   = db.Column(db.Float,       nullable=False)
    is_active   = db.Column(db.Boolean, default=True, nullable=False)
    created_at  = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id':        self.id,
            'name':      self.name,
            'district':  self.district,
            'phone':     self.phone,
            'latitude':  self.latitude,
            'longitude': self.longitude,
            'is_active': self.is_active,
        }

    @staticmethod
    def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Great-circle distance in kilometres between two GPS points."""
        R = 6371.0
        φ1, φ2 = math.radians(lat1), math.radians(lat2)
        Δφ = math.radians(lat2 - lat1)
        Δλ = math.radians(lon2 - lon1)
        a = math.sin(Δφ / 2) ** 2 + math.cos(φ1) * math.cos(φ2) * math.sin(Δλ / 2) ** 2
        return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    @classmethod
    def nearest(cls, lat: float, lon: float) -> 'PoliceStation | None':
        """Return the closest active station to the given coordinates."""
        stations = cls.query.filter_by(is_active=True).all()
        if not stations:
            return None
        return min(stations, key=lambda s: cls.haversine_km(lat, lon, s.latitude, s.longitude))

    @classmethod
    def nearest_with_distance(cls, lat: float, lon: float):
        """Return (station, distance_km) for the closest active station."""
        stations = cls.query.filter_by(is_active=True).all()
        if not stations:
            return None, None
        station = min(stations, key=lambda s: cls.haversine_km(lat, lon, s.latitude, s.longitude))
        dist_km = cls.haversine_km(lat, lon, station.latitude, station.longitude)
        return station, round(dist_km, 2)
