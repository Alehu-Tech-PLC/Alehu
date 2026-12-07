"""Sensitive parent emergency-contact details, separated from account data."""
from datetime import datetime, timezone

from app.extensions import db


class ParentProfile(db.Model):
    __tablename__ = 'parent_profiles'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), unique=True, nullable=False)
    emergency_contact_name = db.Column(db.String(120), nullable=True)
    emergency_contact_phone = db.Column(db.String(30), nullable=True)
    home_address = db.Column(db.Text, nullable=True)
    home_latitude = db.Column(db.Float, nullable=True)
    home_longitude = db.Column(db.Float, nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(
        db.DateTime, default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc), nullable=False,
    )

    user = db.relationship('User', back_populates='parent_profile')

    def to_dict(self):
        return {
            'phone': self.user.phone if self.user else None,
            'emergency_contact_name': self.emergency_contact_name,
            'emergency_contact_phone': self.emergency_contact_phone,
            'home_address': self.home_address,
            'home_latitude': self.home_latitude,
            'home_longitude': self.home_longitude,
        }
