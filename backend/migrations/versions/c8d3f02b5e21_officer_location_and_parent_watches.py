"""officer location, child_name, alert assignment

Revision ID: c8d3f02b5e21
Revises: b7c2e91a4d10
Create Date: 2026-12-07 19:55:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = 'c8d3f02b5e21'
down_revision = 'b7c2e91a4d10'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('users') as batch_op:
        batch_op.add_column(sa.Column('phone', sa.String(length=30), nullable=True))
        batch_op.add_column(sa.Column('latitude', sa.Float(), nullable=True))
        batch_op.add_column(sa.Column('longitude', sa.Float(), nullable=True))
        batch_op.add_column(sa.Column('station_name', sa.String(length=120), nullable=True))

    with op.batch_alter_table('devices') as batch_op:
        batch_op.add_column(sa.Column('child_name', sa.String(length=120), nullable=True))

    with op.batch_alter_table('alerts') as batch_op:
        batch_op.add_column(sa.Column('assigned_officer_id', sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column('assigned_distance_km', sa.Float(), nullable=True))
        batch_op.create_foreign_key(
            'fk_alerts_assigned_officer',
            'users',
            ['assigned_officer_id'],
            ['id'],
        )


def downgrade():
    with op.batch_alter_table('alerts') as batch_op:
        batch_op.drop_constraint('fk_alerts_assigned_officer', type_='foreignkey')
        batch_op.drop_column('assigned_distance_km')
        batch_op.drop_column('assigned_officer_id')

    with op.batch_alter_table('devices') as batch_op:
        batch_op.drop_column('child_name')

    with op.batch_alter_table('users') as batch_op:
        batch_op.drop_column('station_name')
        batch_op.drop_column('longitude')
        batch_op.drop_column('latitude')
        batch_op.drop_column('phone')
