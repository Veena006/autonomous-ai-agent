FROM python:3.12-slim

# Create a dedicated non-root user
RUN useradd --create-home --uid 10001 sandbox

# Set working directory
WORKDIR /workspace

# Use the non-root user
USER sandbox

# Run Python without creating bytecode files
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Default command
CMD ["python", "--version"]