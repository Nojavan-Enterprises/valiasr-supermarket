FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DEFAULT_TIMEOUT=120 \
    PIP_INDEX_URL=https://mirror-pypi.runflare.com/simple/ \
    PIP_TRUSTED_HOST=mirror-pypi.runflare.com \
    UPLOAD_DIR=/app/uploads

COPY requirements.txt .
RUN pip install --no-cache-dir --retries 5 -r requirements.txt

COPY app ./app
COPY scripts ./scripts
RUN mkdir -p \
      /app/uploads/p \
      /app/uploads/stories \
      /app/uploads/avatars \
      /app/uploads/brand \
      /app/uploads/categories \
      /app/uploads/banners

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]