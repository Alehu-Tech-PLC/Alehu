"""secure device pairing codes

Revision ID: b8c9d0e1f2a3
Revises: a7b8c9d0e1f2
"""
from alembic import op
import sqlalchemy as sa

revision = 'b8c9d0e1f2a3'
down_revision = 'a7b8c9d0e1f2'
branch_labels = None
depends_on = None

def upgrade():
    with op.batch_alter_table('devices') as batch_op:
        batch_op.add_column(sa.Column('pairing_code_hash', sa.String(length=255), nullable=True))

def downgrade():
    with op.batch_alter_table('devices') as batch_op:
        batch_op.drop_column('pairing_code_hash')
