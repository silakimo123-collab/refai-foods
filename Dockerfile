FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Copy backend requirements and install
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend code
COPY backend/ ./backend/

# Copy frontend
COPY "ويب سايت/" ./ويب سايت/

# Create data directory
RUN mkdir -p /app/backend

# Expose port
EXPOSE 8000

# Run the application
CMD ["python", "backend/main.py"]
