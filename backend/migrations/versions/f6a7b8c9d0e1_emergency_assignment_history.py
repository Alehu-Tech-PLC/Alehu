"""emergency assignment history and response deadline

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
"""
from alembic import op
import sqlalchemy as sa

revision = 'f6a7b8c9d0e1'
down_revision = 'e5f6a7b8c9d0'
branch_labels = None
depends_on = None

def upgrade():
    with op.batch_alter_table('emergency_escalations') as batch_op:
        batch_op.add_column(sa.Column('response_deadline_at', sa.DateTime(), nullable=True))
    op.create_table('emergency_assignments',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('escalation_id', sa.Integer(), sa.ForeignKey('emergency_escalations.id'), nullable=False),
        sa.Column('officer_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('assigned_by_user_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('reason', sa.String(length=500), nullable=True),
        sa.Column('status', sa.String(length=30), nullable=False),
        sa.Column('assigned_at', sa.DateTime(), nullable=False),
        sa.Column('acknowledged_at', sa.DateTime(), nullable=True),
    )
    op.create_index('ix_emergency_assignments_escalation_id', 'emergency_assignments', ['escalation_id'])

def downgrade():
    op.drop_index('ix_emergency_assignments_escalation_id', table_name='emergency_assignments')
    op.drop_table('emergency_assignments')
    with op.batch_alter_table('emergency_escalations') as batch_op:
        batch_op.drop_column('response_deadline_at')
