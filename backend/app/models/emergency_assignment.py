"""Immutable assignment history for an emergency escalation."""
from datetime import datetime, timezone
from app.extensions import db


class EmergencyAssignment(db.Model):
    __tablename__ = 'emergency_assignments'

    id = db.Column(db.Integer, primary_key=True)
    escalation_id = db.Column(db.Integer, db.ForeignKey('emergency_escalations.id'), nullable=False, index=True)
    officer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    assigned_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    reason = db.Column(db.String(500), nullable=True)
    status = db.Column(db.String(30), nullable=False, default='assigned')
    assigned_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    acknowledged_at = db.Column(db.DateTime, nullable=True)

    escalation = db.relationship('EmergencyEscalation', back_populates='assignments')
    officer = db.relationship('User', foreign_keys=[officer_id])
    assigned_by = db.relationship('User', foreign_keys=[assigned_by_user_id])

    def to_dict(self):
        return {'id': self.id, 'officer_id': self.officer_id, 'assigned_by_user_id': self.assigned_by_user_id,
                'reason': self.reason, 'status': self.status,
                'assigned_at': self.assigned_at.isoformat() if self.assigned_at else None,
                'acknowledged_at': self.acknowledged_at.isoformat() if self.acknowledged_at else None}
