"""Parent-owned trusted locations and their authorized children."""
from datetime import datetime, timezone

from app.extensions import db


safe_location_children = db.Table(
    'safe_location_children',
    db.Column('safe_location_id', db.Integer, db.ForeignKey('safe_locations.id'), primary_key=True),
    db.Column('child_id', db.Integer, db.ForeignKey('children.id'), primary_key=True),
)


class SafeLocation(db.Model):
    __tablename__ = 'safe_locations'

    id = db.Column(db.Integer, primary_key=True)
    parent_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    address = db.Column(db.Text, nullable=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    radius_meters = db.Column(db.Integer, nullable=False, default=100)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(
        db.DateTime, default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc), nullable=False,
    )

    parent = db.relationship('User', back_populates='safe_locations')
    children = db.relationship('Child', secondary=safe_location_children, lazy='selectin')

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'address': self.address,
            'latitude': self.latitude,
            'longitude': self.longitude,
            'radius_meters': self.radius_meters,
            'child_ids': [child.id for child in self.children],
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }
