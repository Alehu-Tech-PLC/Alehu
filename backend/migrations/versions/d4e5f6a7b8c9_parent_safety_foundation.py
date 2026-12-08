"""parent children, emergency profiles, and safe locations

Revision ID: d4e5f6a7b8c9
Revises: c8d3f02b5e21
"""
from alembic import op
import sqlalchemy as sa
from datetime import datetime, timezone


revision = 'd4e5f6a7b8c9'
down_revision = 'c8d3f02b5e21'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'children',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('parent_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('date_of_birth', sa.Date(), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
    )
    op.create_index('ix_children_parent_id', 'children', ['parent_id'])
    op.create_table(
        'parent_profiles',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=False, unique=True),
        sa.Column('emergency_contact_name', sa.String(length=120), nullable=True),
        sa.Column('emergency_contact_phone', sa.String(length=30), nullable=True),
        sa.Column('home_address', sa.Text(), nullable=True),
        sa.Column('home_latitude', sa.Float(), nullable=True),
        sa.Column('home_longitude', sa.Float(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
    )
    op.create_table(
        'safe_locations',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('parent_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('address', sa.Text(), nullable=True),
        sa.Column('latitude', sa.Float(), nullable=False),
        sa.Column('longitude', sa.Float(), nullable=False),
        sa.Column('radius_meters', sa.Integer(), nullable=False, server_default='100'),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
    )
    op.create_index('ix_safe_locations_parent_id', 'safe_locations', ['parent_id'])
    op.create_table(
        'safe_location_children',
        sa.Column('safe_location_id', sa.Integer(), sa.ForeignKey('safe_locations.id'), primary_key=True),
        sa.Column('child_id', sa.Integer(), sa.ForeignKey('children.id'), primary_key=True),
    )
    with op.batch_alter_table('devices') as batch_op:
        batch_op.add_column(sa.Column('child_id', sa.Integer(), nullable=True))
        batch_op.create_foreign_key('fk_devices_child', 'children', ['child_id'], ['id'])
        batch_op.create_index('ix_devices_child_id', ['child_id'])

    # Preserve existing parent dashboards: a legacy child_name becomes a Child
    # record when the device already has a parent account owner.
    connection = op.get_bind()
    devices = sa.table(
        'devices', sa.column('id', sa.Integer()), sa.column('user_id', sa.Integer()),
        sa.column('child_name', sa.String()), sa.column('child_id', sa.Integer()),
    )
    children = sa.table(
        'children', sa.column('id', sa.Integer()), sa.column('parent_id', sa.Integer()),
        sa.column('name', sa.String()), sa.column('created_at', sa.DateTime()), sa.column('updated_at', sa.DateTime()),
    )
    seen = {}
    legacy_devices = connection.execute(
        sa.select(devices.c.id, devices.c.user_id, devices.c.child_name).where(
            devices.c.user_id.isnot(None), devices.c.child_name.isnot(None), devices.c.child_name != '',
        )
    ).all()
    now = datetime.now(timezone.utc)
    for device_id, parent_id, child_name in legacy_devices:
        key = (parent_id, child_name.strip())
        if key not in seen:
            result = connection.execute(children.insert().values(
                parent_id=parent_id, name=key[1], created_at=now, updated_at=now,
            ))
            seen[key] = result.inserted_primary_key[0]
        connection.execute(
            devices.update().where(devices.c.id == device_id).values(child_id=seen[key])
        )


def downgrade():
    with op.batch_alter_table('devices') as batch_op:
        batch_op.drop_index('ix_devices_child_id')
        batch_op.drop_constraint('fk_devices_child', type_='foreignkey')
        batch_op.drop_column('child_id')
    op.drop_table('safe_location_children')
    op.drop_index('ix_safe_locations_parent_id', table_name='safe_locations')
    op.drop_table('safe_locations')
    op.drop_table('parent_profiles')
    op.drop_index('ix_children_parent_id', table_name='children')
    op.drop_table('children')
