"""Classify existing dramas as AI live-action without rewriting their history."""
from alembic import op
import sqlalchemy as sa

revision='f24a20261115'
down_revision='f23a20261105'
branch_labels=None
depends_on=None


def upgrade():
    with op.batch_alter_table('dramas') as batch:
        batch.add_column(sa.Column('drama_kind',sa.String(24),nullable=False,server_default='ai_live_action',
            comment='剧种：ai_live_action AI真人剧；live_action 真人剧'))
        batch.create_check_constraint(op.f('ck_dramas_valid_drama_kind'),"drama_kind IN ('ai_live_action','live_action')")


def downgrade():
    with op.batch_alter_table('dramas') as batch:
        batch.drop_constraint(op.f('ck_dramas_valid_drama_kind'),type_='check')
        batch.drop_column('drama_kind')
