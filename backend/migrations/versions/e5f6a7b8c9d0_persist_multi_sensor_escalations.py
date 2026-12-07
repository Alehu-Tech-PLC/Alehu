"""persist multi-sensor emergencies

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
"""
from alembic import op
import sqlalchemy as sa

revision = 'e5f6a7b8c9d0'
down_revision = 'd4e5f6a7b8c9'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'emergency_escalations',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('device_id', sa.Integer(), sa.ForeignKey('devices.id'), nullable=False),
        sa.Column('customer_id', sa.Integer(), sa.ForeignKey('customers.id'), nullable=True),
        sa.Column('status', sa.String(length=30), nullable=False),
        sa.Column('threat_level', sa.String(length=20), nullable=False),
        sa.Column('sensor_types', sa.JSON(), nullable=False),
        sa.Column('event_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('assigned_officer_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('assigned_distance_km', sa.Float(), nullable=True),
        sa.Column('first_event_at', sa.DateTime(), nullable=False),
        sa.Column('last_event_at', sa.DateTime(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
    )
    op.create_index('ix_emergency_escalations_device_id', 'emergency_escalations', ['device_id'])
    op.create_index('ix_emergency_escalations_status', 'emergency_escalations', ['status'])


def downgrade():
    op.drop_index('ix_emergency_escalations_status', table_name='emergency_escalations')
    op.drop_index('ix_emergency_escalations_device_id', table_name='emergency_escalations')
    op.drop_table('emergency_escalations')
