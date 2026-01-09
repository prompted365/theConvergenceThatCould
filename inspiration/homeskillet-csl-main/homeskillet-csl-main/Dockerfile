# Multi-stage build for unified orchestrator
FROM rust:1.76-slim AS builder

# Install build dependencies
RUN apt-get update && apt-get install -y \
    pkg-config \
    libssl-dev \
    python3-dev \
    python3-pip \
    && rm -rf /var/lib/apt/lists/*

# Set up workspace
WORKDIR /build
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates

# Build release binary
RUN cargo build --release --bin service

# Runtime stage
FROM python:3.11-slim

# Install runtime dependencies
RUN apt-get update && apt-get install -y \
    ca-certificates \
    libssl3 \
    && rm -rf /var/lib/apt/lists/*

# Install Python ML dependencies (no MLX in container - HostedAI only)
RUN pip install --no-cache-dir \
    anthropic \
    requests \
    pydantic

# Copy binary from builder
COPY --from=builder /build/target/release/service /usr/local/bin/orchestrator

# Create config directory
RUN mkdir -p /root/.orchestrator

# Expose port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:8080/health || exit 1

# Set environment for HostedAI mode
ENV ORCHESTRATOR__DEPLOYMENT=hosted_ai
ENV RUST_LOG=info

# Run the service
CMD ["orchestrator"]