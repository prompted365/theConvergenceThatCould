# Deployment Guide

**✅ All Build Issues Resolved!**

This guide covers deploying the Homeskillet OA4 Rust unified orchestrator in production environments. All major build issues have been resolved, making deployment reliable and straightforward.

## Prerequisites

### Required
- Rust 1.70+ installed
- Docker (optional, for containerized deployment)

### Optional (for PyMLX support)
- Python 3.8+ (Apple Silicon only) 
- MLX-compatible hardware (Apple Silicon)
- Node.js 18+ (for WASM builds)

### ✅ Deployment Modes Available

1. **Lightweight Mode** (Production Ready) - No Python dependencies
2. **Full Mode** - With PyMLX inference support (Apple Silicon only)
3. **HostedAI Mode** - Cloud GPU integration
4. **WASM Mode** - Edge deployment
5. **Python Extension** - Direct Python integration

## Environment Setup

### 1. Clone and Prepare

```bash
git clone https://github.com/promptedllc/homeskillet-oa4-rs.git
cd homeskillet-oa4-rs

# Quick start - lightweight deployment (no Python dependencies)
cargo build --release -p service

# OR build entire workspace with all features
cargo build --workspace --all-features

# Create environment file if needed
cp .env.example .env 2>/dev/null || echo "# No .env.example found, creating from scratch" > .env
# Edit .env with your configuration if using HostedAI
nano .env
```

### 2. Configure Services

#### GitHub OAuth App

1. Go to GitHub Settings > Developer settings > OAuth Apps
2. Create a new OAuth App with:
   - Homepage URL: `https://your-domain.com`
   - Authorization callback URL: `https://your-domain.com/api/auth/callback`
3. Copy the Client ID and Client Secret to `.env`

#### HostedAI Integration

1. Contact HostedAI for API credentials
2. Update `.env` with provided values:
   ```
   HOSTED_AI_BASE_URL=<provided-by-hostedai>
   HOSTED_AI_API_KEY=<your-api-key>
   HOSTED_AI_POOL_ID=<your-pool-id>
   ```

### 3. Build Components

#### ✅ Lightweight Mode (Recommended for Production)

**This mode builds successfully without any Python dependencies!**

```bash
# Build and run immediately (no setup required)
cargo run -p service

# Or build all components at once
cargo build --workspace --release

# Build components separately
cargo build --release -p service           # HTTP service
cargo build --release -p orchestrator      # Core engine
cargo build --release -p harpoon-core      # Fusion engine
cargo build --release -p harpoon_bridge    # Bridge layer
cargo build --release -p wasm_classifier   # WASM classifier
cargo build --release -p mcp_server        # MCP server
cargo build --release -p resources         # Resource management
cargo build --release -p engine_pymlx      # MLX engine

# Build WASM for web deployment
cargo build --target wasm32-unknown-unknown -p wasm_classifier
```

#### Full Mode (Apple Silicon + MLX)

```bash
# Initialize development environment
make init  # Installs wasm-pack, sets up Python env

# Build with PyMLX features (requires proper Python setup)
cargo build --release -p service --features pymlx
cargo build --release -p orchestrator --features pymlx
cargo build --release -p pyffi              # Python extension

# Build Python wheel for distribution
make wheel
```

#### 🔧 Build Troubleshooting

If you encounter build issues:

```bash
# Clean build artifacts and start fresh
make clean
cargo clean

# Verify Rust toolchain
rustc --version  # Should be 1.70+

# Test lightweight build (should always work)
cargo build -p service

# Check Python setup (if using PyMLX)
python3 --version
pip list | grep -E "(mlx|pyo3)"
```

## Deployment Options

### Option 1: Systemd Service (Linux)

1. Create service file:
```bash
sudo nano /etc/systemd/system/homeskillet.service
```

2. Add configuration:
```ini
[Unit]
Description=Homeskillet Unified Orchestrator
After=network.target

[Service]
Type=simple
User=homeskillet
WorkingDirectory=/opt/homeskillet
Environment="RUST_LOG=info"
EnvironmentFile=/opt/homeskillet/.env
ExecStart=/opt/homeskillet/target/release/service
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

3. Enable and start:
```bash
sudo systemctl daemon-reload
sudo systemctl enable homeskillet
sudo systemctl start homeskillet
```

### Option 2: Docker Deployment

1. Build Docker image (lightweight mode):
```dockerfile
# Multi-stage build for lightweight deployment
FROM rust:1.70-slim as builder

# Install build dependencies
RUN apt-get update && apt-get install -y \
    pkg-config \
    libssl-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY . .

# Build only the service (no Python dependencies)
RUN cargo build --release -p service

# Runtime stage  
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y \
    ca-certificates \
    libssl3 \
    curl \
    && rm -rf /var/lib/apt/lists/*
    
COPY --from=builder /app/target/release/service /usr/local/bin/

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:8080/health || exit 1

EXPOSE 8080
CMD ["service"]
```

2. Run container:
```bash
docker build -t homeskillet-oa4-rs .

# Simple run
docker run -d --name homeskillet \
  -p 8080:8080 \
  homeskillet-oa4-rs

# With HostedAI configuration
docker run -d --name homeskillet \
  -e HOSTED_AI_BASE_URL=https://api.hosted.ai \
  -e HOSTED_AI_API_KEY=your-api-key \
  -e HOSTED_AI_POOL_ID=your-pool \
  -p 8080:8080 \
  homeskillet-oa4-rs
```

### Option 3: Kubernetes Deployment

See `k8s/deployment.yaml` for Kubernetes manifests.

## Web UI Deployment

### 1. Build Web UI

```bash
cd web-ui
npm install
npm run build
```

### 2. Deploy with Nginx

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        root /var/www/homeskillet/web-ui/out;
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /mcp {
        proxy_pass http://localhost:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

## Production Checklist

### Security

- [ ] Enable TLS/SSL for all endpoints
- [ ] Set strong API keys in `.env`
- [ ] Configure CORS properly
- [ ] Enable rate limiting
- [ ] Set up fail2ban for brute force protection
- [ ] Regular security updates

### Monitoring

- [ ] Configure Prometheus metrics endpoint
- [ ] Set up Grafana dashboards
- [ ] Enable distributed tracing
- [ ] Configure alerting rules
- [ ] Set up log aggregation

### Performance

- [ ] Enable Redis for session storage
- [ ] Configure CDN for static assets
- [ ] Enable HTTP/2
- [ ] Set up load balancing
- [ ] Configure autoscaling policies

### Backup & Recovery

- [ ] Regular database backups
- [ ] Configuration backup
- [ ] Document recovery procedures
- [ ] Test disaster recovery plan

## Troubleshooting

### Common Issues

1. **Port Already in Use**
   ```bash
   # Check what's using the port
   lsof -i :8080
   # Kill the process or change port in .env
   ```

2. **WebSocket Connection Failed**
   - Check firewall rules
   - Ensure proxy is configured for WebSocket upgrade
   - Verify MCP_WS_PORT in `.env`

3. **GitHub OAuth Errors**
   - Verify callback URL matches OAuth app settings
   - Check GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET
   - Ensure HTTPS is enabled in production

4. **HostedAI Connection Issues**
   - Verify API credentials
   - Check network connectivity
   - Review rate limits

### Logs

```bash
# Service logs
journalctl -u homeskillet -f

# Docker logs
docker logs -f homeskillet

# Application logs
tail -f /var/log/homeskillet/app.log
```

## Maintenance

### Updates

```bash
# Pull latest changes
git pull origin main

# Rebuild
make clean
make build

# Restart service
sudo systemctl restart homeskillet
```

### Database Migrations

```bash
# Run migrations (if applicable)
./scripts/migrate.sh
```

### Certificate Renewal

Set up auto-renewal with certbot:
```bash
certbot renew --dry-run
```

## Support

- GitHub Issues: https://github.com/prompted365/homeskillet-csl/issues
- Documentation: https://docs.prompted365.com
- Email: support@prompted365.com