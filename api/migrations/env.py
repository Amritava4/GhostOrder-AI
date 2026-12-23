import os, re
from alembic import context
from sqlalchemy import create_engine

url = re.sub(
    r"^postgres(ql)?://",
    "postgresql+psycopg://",
    os.getenv("DATABASE_URL", "sqlite:///demo.db"),
)
engine = create_engine(url)
try:
    with engine.begin() as conn:
        context.configure(connection=conn)
        with context.begin_transaction():
            context.run_migrations()
finally:
    engine.dispose()
