FROM python:3.12-slim

# Create a dedicated non-root user
RUN useradd --create-home --uid 10001 sandbox

# Set working directory
WORKDIR /workspace

# Copy project dependency file
COPY requirements.txt /tmp/requirements.txt

# Install project dependencies during image build
RUN pip install --no-cache-dir -r /tmp/requirements.txt

# Switch to non-root user
USER sandbox

# Python environment settings
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

CMD ["python", "--version"]