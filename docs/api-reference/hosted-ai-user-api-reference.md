# Hosted.AI User Panel API - Complete Reference

**Base URL**: `https://user-sandbox2.hostedai.dev/api`

**Authentication**: Bearer token OR one-time login token

**Purpose**: Customers (like Sunlink) use this API to **consume GPU resources, launch workloads, and track billing**.

---

## 🔐 Authentication

### 1. Create One-Time Login Token (Admin Creates)
**Endpoint**: `POST /create-otl`

Prompted LLC uses this to onboard new customers.

**Request**:
```json
{
  "email": "solar@sunlink.ai",
  "name": "Sunlink Solar Team",
  "team_id": "team-sunlink",
  "role_id": "customer",
  "send_email_invite": false,
  "pre_onboard": true,
  "randomize_password": true,
  "user_details": {
    "company": "Sunlink AI",
    "use_case": "solar image enhancement"
  },
  "onboard_config": {
    "default_pool": "sunlink-image-enhancement",
    "quota_gpu_hours": 1000
  }
}
```

**Response**:
```json
{
  "otl_token": "otl-abc123def456",
  "login_url": "https://user-sandbox2.hostedai.dev/login/otl?token=otl-abc123def456",
  "expires_at": "2026-01-06T12:00:00Z"
}
```

**Use Case**: Prompted creates Sunlink's account and sends login link.

---

### 2. User Login
**Endpoint**: `POST /login`

**Request**:
```json
{
  "email": "solar@sunlink.ai",
  "password": "sunlink-secure-pass"
}
```

**Response**:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user_id": "user-123",
  "team_id": "team-sunlink",
  "expires_at": "2026-01-12T12:00:00Z"
}
```

---

### 3. Login with One-Time Token
**Endpoint**: `GET /login/otl?token={otl_token}`

User clicks link from onboarding email → auto-login.

---

## 💰 Billing & Usage

### 1. Get Team Billing
**Endpoint**: `GET /team-billing/{team_id}/{start_date}/{end_date}/{interval}/{timezone}`

**Example**: `GET /team-billing/team-sunlink/2026-01-01/2026-01-31/daily/America%2FLos_Angeles`

**Response**:
```json
{
  "team_id": "team-sunlink",
  "billing_period": {
    "start": "2026-01-01T00:00:00Z",
    "end": "2026-01-31T23:59:59Z"
  },
  "total_cost_usd": 1247.50,
  "breakdown": [
    {
      "date": "2026-01-05",
      "gpu_hours": 12.5,
      "compute_cost_usd": 62.50,
      "storage_cost_usd": 1.20,
      "total_cost_usd": 63.70
    }
  ]
}
```

---

### 2. Get Billing by Workspace
**Endpoint**: `GET /team-billing/group-by-workspace/{team_id}/{start_date}/{end_date}/{interval}/{timezone}`

**Response**:
```json
{
  "team_id": "team-sunlink",
  "workspaces": [
    {
      "workspace_id": "ws-solar-enhancement",
      "workspace_name": "Solar Image Enhancement",
      "total_cost_usd": 875.00,
      "gpu_hours": 175.0,
      "breakdown": [...]
    },
    {
      "workspace_id": "ws-model-training",
      "workspace_name": "Model Training",
      "total_cost_usd": 372.50,
      "gpu_hours": 74.5,
      "breakdown": [...]
    }
  ]
}
```

**Use Case**: Sunlink tracks costs per project (solar enhancement vs model training).

---

### 3. Get GPUaaS Pool Billing
**Endpoint**: `GET /team-billing/gpuaas-pool/{team_id}/{start_date}/{end_date}/{interval}/{region_id}/{timezone}`

**Example**: `GET /team-billing/gpuaas-pool/team-sunlink/2026-01-01/2026-01-31/daily/1/UTC`

**Response**:
```json
{
  "team_id": "team-sunlink",
  "region_id": 1,
  "pool_usage": [
    {
      "pool_id": 42,
      "pool_name": "sunlink-image-enhancement",
      "gpu_hours": 125.0,
      "cost_usd": 625.00,
      "breakdown": [
        {
          "date": "2026-01-05",
          "gpu_hours": 8.5,
          "cost_usd": 42.50
        }
      ]
    }
  ]
}
```

---

### 4. Get Shared Storage Billing
**Endpoint**: `GET /team-billing/shared-storage/{team_id}/{start_date}/{end_date}/{interval}/{region_id}/{timezone}`

**Response**:
```json
{
  "team_id": "team-sunlink",
  "storage_usage_gb": 250.5,
  "cost_usd": 12.53,
  "breakdown": [...]
}
```

---

### 5. Get Workspace Billing
**Endpoint**: `GET /workspace-billing/{workspace_id}/{start_date}/{end_date}/{interval}/{timezone}`

---

## 🚀 GPU Workload Management

**Note**: The User Panel API JSON shows billing endpoints but NOT workload deployment endpoints. These are likely handled via:

1. **Kubernetes API** (direct kubectl access)
2. **Hosted.AI CLI** (not documented in API extract)
3. **Custom deployment API** (not in extract)

### Inferred Workflow (Based on Admin API)

```bash
# 1. Sunlink gets pool assignment from Prompted
pool_id = 42  # "sunlink-image-enhancement"

# 2. Deploy inference workload (via kubectl or CLI)
kubectl apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: real-esrgan-inference
  namespace: sunlink
spec:
  replicas: 2
  selector:
    matchLabels:
      app: esrgan
  template:
    metadata:
      labels:
        app: esrgan
    spec:
      containers:
      - name: esrgan
        image: prompted/real-esrgan:latest
        resources:
          limits:
            nvidia.com/gpu: 1  # Request 1 GPU slice
        ports:
        - containerPort: 8000
      nodeSelector:
        hostedai.dev/pool-id: "42"
EOF

# 3. Expose service
kubectl expose deployment real-esrgan-inference \
  --type=NodePort \
  --port=8000 \
  --name=esrgan-service

# 4. Get service endpoint
kubectl get svc esrgan-service -n sunlink
# → Returns node_port: 30080

# 5. Call inference API
curl -X POST http://{node_ip}:30080/enhance \
  -H "Content-Type: application/json" \
  -d '{
    "image_url": "https://sunlink-solar.s3.amazonaws.com/assessments/abc123/rgb.png",
    "scale_factor": 4,
    "model": "RealESRGAN_x4plus"
  }'
```

---

## 🎯 Customer (Sunlink) Workflow

### Phase 1: Onboarding

```bash
# 1. Prompted creates Sunlink account
POST /create-otl
{
  "email": "solar@sunlink.ai",
  "team_id": "team-sunlink",
  "onboard_config": {
    "default_pool": "sunlink-image-enhancement"
  }
}
# → Sunlink receives login link

# 2. Sunlink logs in
GET /login/otl?token=otl-abc123

# 3. Sunlink gets bearer token for API calls
```

---

### Phase 2: Deploy Workload

```bash
# Sunlink deploys Real-ESRGAN inference service
# (via kubectl or Hosted.AI CLI)

# Pod requests GPU slice from pool 42
# Kubernetes schedules pod on GPU node
# Service exposed via NodePort
```

---

### Phase 3: Call Inference API

```bash
# Sunlink's backend calls GPU inference
POST http://203.0.113.50:30080/enhance
{
  "image_url": "s3://sunlink-solar/assessments/xyz/rgb.png",
  "scale_factor": 4
}

# Response:
{
  "enhanced_image_url": "s3://sunlink-solar/assessments/xyz/rgb_4k.png",
  "processing_time_ms": 2340,
  "gpu_id": "GPU-abc123",
  "cost_usd": 0.012
}
```

---

### Phase 4: Monitor Usage

```bash
# 1. Check daily usage
GET /team-billing/team-sunlink/2026-01-05/2026-01-05/hourly/UTC

# 2. Get pool-specific costs
GET /team-billing/gpuaas-pool/team-sunlink/2026-01-01/2026-01-31/daily/1/UTC

# 3. Verify under quota
# If quota = 1000 GPU hours/month
# Current usage = 125 hours
# Remaining = 875 hours
```

---

## 📊 Key Integrations for Sunlink

### Integration Point 1: Solar Assessment Trigger

**File**: `ghl-oauth2-redis-postgres/src/routes/sunlink/webhooks/createReportUrl.ts`

```typescript
import { HostedAiClient } from '@prompted/hosted-ai-user-client';

const hostedAi = new HostedAiClient({
  baseUrl: 'https://user-sandbox2.hostedai.dev',
  token: process.env.HOSTED_AI_SUNLINK_TOKEN,
  teamId: 'team-sunlink',
});

// After geocoding and solar API call
const enhancedImage = await hostedAi.enhanceImage({
  imageUrl: assessment.rgb_url,
  scaleFactor: 4,
  model: 'RealESRGAN_x4plus',
});

assessment.rgb_url_4k = enhancedImage.url;
assessment.enhancement_cost_usd = enhancedImage.cost;
```

---

### Integration Point 2: Billing Webhook

**File**: `ghl-oauth2-redis-postgres/src/routes/billing/hosted-ai-webhook.ts`

```typescript
// Hosted.AI posts usage data to Sunlink
POST /billing/hosted-ai-usage
{
  "team_id": "team-sunlink",
  "date": "2026-01-05",
  "gpu_hours": 8.5,
  "cost_usd": 42.50,
  "breakdown": [
    {
      "job_id": "esrgan-abc123",
      "assessment_id": "solar-xyz789",
      "gpu_seconds": 2340,
      "cost_usd": 0.012
    }
  ]
}

// Sunlink stores in database for internal billing
await supabase.from('gpu_usage').insert({
  date: '2026-01-05',
  cost_usd: 42.50,
  gpu_hours: 8.5,
  provider: 'hosted_ai',
});
```

---

## 🔗 Critical Missing Endpoints

**Not in API extract, but likely exist:**

1. **Deploy Workload** - `POST /workspaces/{id}/deployments`
2. **List Deployments** - `GET /workspaces/{id}/deployments`
3. **Get Deployment Logs** - `GET /deployments/{id}/logs`
4. **Scale Deployment** - `PATCH /deployments/{id}/scale`
5. **Delete Deployment** - `DELETE /deployments/{id}`

**These are probably in:**
- Kubernetes API (direct access)
- Hosted.AI CLI tool
- Separate "Compute API" not in extract

---

## 📈 Billing Rate Reference

**Assumed Rates** (need confirmation from Hosted.AI):

| Resource | Rate |
|----------|------|
| H100 GPU (full) | $5.00/hour |
| H100 GPU (1/4 slice) | $1.25/hour |
| Shared storage | $0.05/GB/month |
| Data transfer (egress) | $0.09/GB |

**Sunlink Scenario**:
- 500 assessments/day
- 2.5 sec GPU time per assessment
- $0.001 per assessment
- $500/day = $15,000/month

---

## 🎯 Next Steps

1. **Confirm workload deployment API** - Contact Hosted.AI for missing endpoints
2. **Build operationTorque orchestration layer** - Wrapper around both Admin + User APIs
3. **Create Sunlink connector** - Integration in ghl-oauth2-redis-postgres
4. **Set up billing automation** - Track costs per assessment

---

**Status**: User Panel API documented (partial - billing complete, workload deployment inferred)
**Next**: Design operationTorque orchestration module
