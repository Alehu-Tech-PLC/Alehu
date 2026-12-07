"""Persisted multi-sensor emergencies; single sensor alerts never create these."""
from datetime import datetime, timezone

from app.extensions import db


class EmergencyEscalation(db.Model):
    __tablename__ = 'emergency_escalations'

    id = db.Column(db.Integer, primary_key=True)
    device_id = db.Column(db.Integer, db.ForeignKey('devices.id'), nullable=False, index=True)
    customer_id = db.Column(db.Integer, db.ForeignKey('customers.id'), nullable=True)
    status = db.Column(db.String(30), nullable=False, default='active', index=True)
    threat_level = db.Column(db.String(20), nullable=False)
    sensor_types = db.Column(db.JSON, nullable=False)
    event_count = db.Column(db.Integer, nullable=False, default=0)
    assigned_officer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    assigned_distance_km = db.Column(db.Float, nullable=True)
    response_deadline_at = db.Column(db.DateTime, nullable=True)
    first_event_at = db.Column(db.DateTime, nullable=False)
    last_event_at = db.Column(db.DateTime, nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    device = db.relationship('Device')
    assigned_officer = db.relationship('User', foreign_keys=[assigned_officer_id])
    assignments = db.relationship('EmergencyAssignment', back_populates='escalation', lazy='dynamic', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id, 'device_id': self.device_id, 'customer_id': self.customer_id,
            'status': self.status, 'threat_level': self.threat_level,
            'sensor_types': self.sensor_types or [], 'sensor_count': len(self.sensor_types or []),
            'event_count': self.event_count, 'assigned_officer_id': self.assigned_officer_id,
            'assigned_distance_km': self.assigned_distance_km,
            'response_deadline_at': self.response_deadline_at.isoformat() if self.response_deadline_at else None,
            'assignments': [assignment.to_dict() for assignment in self.assignments.order_by('assigned_at').all()],
            'first_event_at': self.first_event_at.isoformat() if self.first_event_at else None,
            'last_event_at': self.last_event_at.isoformat() if self.last_event_at else None,
        }
