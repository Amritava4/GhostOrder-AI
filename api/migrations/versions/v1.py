from alembic import op
import sqlalchemy as sa

revision = "restaurant01"
down_revision = None


def upgrade():
    if op.get_bind().dialect.name == "postgresql":
        op.execute("CREATE EXTENSION IF NOT EXISTS postgis")
    if not sa.inspect(op.get_bind()).has_table("demo_bookings"):
        op.create_table(
            "demo_bookings",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column("party", sa.Integer),
            sa.Column("slot", sa.String(16)),
            sa.Column("status", sa.String(16)),
        )
    op.create_table(
        "cases",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("payload", sa.Text, nullable=False),
        sa.Column("state", sa.String(20), nullable=False),
    )
