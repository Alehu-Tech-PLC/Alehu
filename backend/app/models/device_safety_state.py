"""Last known safe-zone state per device, used to avoid duplicate geofence alerts."""
from datetime import datetime, timezone
from app.extensions import db


class DeviceSafetyState(db.Model):
    __tablename__ = 'device_safety_states'

    device_id = db.Column(db.Integer, db.ForeignKey('devices.id'), primary_key=True)
    is_in_safe_zone = db.Column(db.Boolean, nullable=True)
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    device = db.relationship('Device')
