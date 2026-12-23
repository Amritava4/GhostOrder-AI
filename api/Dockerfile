FROM python:3.12-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -m demo && chown demo /srv
COPY app.py desk.py index.html desk.html desk.js alembic.ini ./
COPY migrations ./migrations
USER demo
CMD ["sh","-c","exec uvicorn app:app --host 0.0.0.0 --port ${PORT:-8000}"]
