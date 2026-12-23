from alembic import op
import sqlalchemy as sa

revision = "regression02"
down_revision = "restaurant01"


def upgrade():
    op.create_table(
        "regressions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("source_id", sa.String(36), nullable=False, unique=True),
        sa.Column("message", sa.Text, nullable=False),
        sa.Column("expected", sa.Text, nullable=False),
        sa.Column("note", sa.Text, nullable=False),
        sa.Column("fault", sa.String(20)),
        sa.Column("expected_verdict", sa.String(20)),
        sa.Column("result", sa.Text),
        sa.Column("run_at", sa.String(40)),
    )
