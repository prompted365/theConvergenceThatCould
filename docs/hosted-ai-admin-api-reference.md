# Hosted.AI Admin API - Complete Reference

**Base URL**: `https://admin-sandbox2.hostedai.dev/api`

**Authentication**: Bearer token in `Authorization` header

**Purpose**: Prompted LLC uses this API to **provision, manage, and monitor GPU infrastructure** for customers like Sunlink.

---

## 🏗️ Infrastructure Management

### GPU Node Management

#### 1. Add GPU Node
**Endpoint**: `POST /gpuaas/node/add`

Register a physical GPU server into Hosted.AI cluster.

**Request Body**:
```json
{
  "external_service_ip": "string",      // Public IP
  "node_ip": "string",                  // Internal IP
  "port": 22,                           // SSH port
  "username": "string",                 // SSH username
  "name": "string",                     // Node identifier
  "region_id": 0,                       // Region ID
  "volume_group": "string",             // LVM volume group
  "is_controller_node": false,          // K8s controller role
  "is_worker_node": true,               // K8s worker role
  "is_gateway_service": false,          // Gateway service
  "is_storage_service": false           // Storage service
}
```

**Response**:
```json
{
  "id": 123,
  "name": "prompted-gpu-node-01",
  "node_ip": "10.0.1.50",
  "external_service_ip": "203.0.113.50",
  "region_id": 1,
  "cores": 64,
  "total_memory_in_mb": 262144,
  "total_disk_in_mb": 2097152,
  "nvidia_driver_version": "535.104.05",
  "initialize_state_status_code": 0,    // 0=pending, 1=success
  "k8s_join_state_status_code": 0
}
```

**Use Case**: Prompted adds their H100 server to cluster.

---

#### 2. Initialize Node
**Endpoint**: `GET /gpuaas/node/init?gpuaas_node_id={id}`

Triggers Ansible playbook to configure node (install drivers, K8s, GPU operator).

**Response**: Async job started (poll status via logs endpoint)

---

#### 3. Get Node Details
**Endpoint**: `GET /gpuaas/node/{gpuaas_node_id}`

**Response**:
```json
{
  "id": 123,
  "name": "prompted-gpu-node-01",
  "node_ip": "10.0.1.50",
  "cores": 64,
  "total_memory_in_mb": 262144,
  "nvidia_driver_version": "535.104.05",
  "gpus": [
    {
      "id": 1,
      "gpu_id": "GPU-abc123",
      "uuid": "GPU-abc123-def456",
      "gpu_model": "NVIDIA H100",
      "vendor": "NVIDIA",
      "assignment_status": "UNASSIGNED"  // UNASSIGNED|ASSIGNING|ASSIGNED|UNASSIGNING|UNAVAILABLE
    },
    {
      "id": 2,
      "gpu_id": "GPU-xyz789",
      "uuid": "GPU-xyz789-uvw012",
      "gpu_model": "NVIDIA H100",
      "vendor": "NVIDIA",
      "assignment_status": "ASSIGNED"
    }
  ],
  "region": {
    "id": 1,
    "region_name": "us-west-2",
    "city": "San Francisco",
    "country": "United States",
    "accelerator_type": "gpu"
  }
}
```

---

#### 4. Scan GPUs
**Endpoint**: `GET /gpuaas/node/scan_gpus?gpuaas_node_id={id}`

Detects all GPUs on node (runs `nvidia-smi`).

**Response**:
```json
{
  "request_id": "scan-abc123",
  "status": "pending",          // pending|running|completed|error
  "gpuaas_node_id": 123,
  "gpus": [
    {
      "id": 1,
      "gpu_id": "GPU-abc123",
      "gpu_model": "NVIDIA H100",
      "vendor": "NVIDIA",
      "pci_addr": "0000:17:00.0",
      "device_id": "2331",
      "vendor_id": "10de",
      "assignment_status": "UNASSIGNED",
      "pool_id": null
    }
  ]
}
```

---

#### 5. List All Nodes
**Endpoint**: `GET /gpuaas/node/list?region_id={id}`

**Response**: Array of node objects

---

#### 6. Node Logs
**Endpoint**: `GET /gpuaas/node/{gpuaas_node_id}/logs?page=1&itemsPerPage=50`

**Response**:
```json
{
  "items": [
    {
      "id": 1,
      "gpuaas_node_id": 123,
      "created_at": "2026-01-05T12:30:00Z",
      "log_type": "ansible_file_log",  // ansible_file_log|system_log
      "log_level": "INFO",              // INFO|WARN|ERROR
      "raw_log": "Installing NVIDIA driver...",
      "metadata": {
        "playbook": "install_nvidia_driver.yml"
      }
    }
  ],
  "page": 1,
  "per_page": 50,
  "total_items": 150,
  "total_pages": 3
}
```

---

#### 7. Lock/Unlock Node
**Endpoint**: `POST /gpuaas/node/{gpuaas_node_id}/lock`
**Endpoint**: `POST /gpuaas/node/{gpuaas_node_id}/unlock`

Prevents concurrent modifications.

**Response**:
```json
{
  "success": true,
  "node_id": 123,
  "message": "Node locked successfully"
}
```

---

### GPU Pool Management

Pools group GPUs for time-slicing and multi-tenancy.

#### 1. Create Pool
**Endpoint**: `POST /gpuaas/pool/create`

**Request**:
```json
{
  "gpuaas_id": 1,                   // Region/cluster ID
  "pool": {
    "pool_name": "sunlink-solar-enhancement",
    "security_level": "medium",     // low|medium|high
    "sharing_ratio": 4,             // Time-slicing ratio (4 = 4 tenants share 1 GPU)
    "time_quantum_in_sec": 5,       // Time slice duration
    "attach_gpu_ids": [
      "GPU-abc123",
      "GPU-xyz789"
    ]
  }
}
```

**Response**:
```json
{
  "id": 42,
  "pool_name": "sunlink-solar-enhancement",
  "gpuaas_id": 1,
  "security_level": "medium",
  "sharing_ratio": 4,
  "time_quantum_in_sec": 5,
  "status": "active",
  "gpu_model_type": "NVIDIA H100",
  "gpu_vendor_type": "NVIDIA",
  "created_at": "2026-01-05T12:00:00Z"
}
```

**Use Case**: Create dedicated pool for Sunlink image enhancement workloads.

---

#### 2. List Pools
**Endpoint**: `GET /gpuaas/pools/all`

**Response**: Array of pool objects

---

#### 3. Delete Pool
**Endpoint**: `DELETE /gpuaas/pools/{pool_id}/delete`

---

### Region Management

Regions map to physical locations/clusters.

#### 1. Create Region
**Endpoint**: `POST /regions`

**Request**:
```json
{
  "region_name": "us-west-prompted-hq",
  "accelerator_type": "gpu",        // gpu|npu
  "city": "San Francisco",
  "country": "United States",
  "country_code": "US",
  "address": "123 Market St",
  "zipcode": "94103",
  "lat": 37.7749,
  "lng": -122.4194
}
```

**Response**:
```json
{
  "id": 1,
  "status": "success",
  "message": "Region created"
}
```

---

#### 2. List Regions
**Endpoint**: `GET /regions`

---

#### 3. Get Region Details
**Endpoint**: `GET /regions/{id}`

**Response**:
```json
{
  "region": {
    "id": 1,
    "region_name": "us-west-prompted-hq",
    "city": "San Francisco",
    "accelerator_type": "gpu",
    "cluster_id": 1,
    "status": {
      "compute": "enabled",
      "gpuaas": "enabled"
    }
  },
  "cluster_name": "prompted-cluster-01",
  "gpuaas_node": "prompted-gpu-node-01",
  "compute_status": "enabled",
  "gpuaas_status": "enabled"
}
```

---

#### 4. Map Cluster to Region
**Endpoint**: `PUT /regions/{id}/cluster-mapping`

**Request**:
```json
{
  "cluster_id": 1
}
```

---

### Service Exposure

#### Get Exposed Services
**Endpoint**: `GET /gpuaas/{gpuaas_id}/exposed-services?team_id={team_id}`

Lists Kubernetes services (inference endpoints).

**Response**:
```json
{
  "count": 2,
  "services": [
    {
      "id": 1,
      "service_name": "real-esrgan-inference",
      "pod_name": "esrgan-deployment-abc123",
      "service_ip": "10.96.1.50",
      "node_port": 30080,
      "pod_port": 8000,
      "protocol": "TCP",
      "team_id": "team-sunlink",
      "status": "Running",
      "created_at": "2026-01-05T12:00:00Z"
    }
  ]
}
```

---

## 🔧 Operational Workflows

### Workflow 1: Provision New GPU Node

```bash
# 1. Add node to cluster
POST /gpuaas/node/add
{
  "name": "prompted-gpu-h100-01",
  "node_ip": "10.0.1.50",
  "external_service_ip": "203.0.113.50",
  "region_id": 1,
  "username": "ubuntu",
  "port": 22,
  "is_worker_node": true
}
# → Returns node_id: 123

# 2. Initialize node (install drivers, K8s, GPU operator)
GET /gpuaas/node/init?gpuaas_node_id=123
# → Triggers Ansible playbook

# 3. Monitor initialization
GET /gpuaas/node/123/logs?page=1
# Poll until initialize_state_status_code = 1

# 4. Scan for GPUs
GET /gpuaas/node/scan_gpus?gpuaas_node_id=123
# → Returns list of GPUs

# 5. Join to K8s cluster
POST /gpuaas/node/join?joinee_node_id=123&region_id=1
# → Node becomes K8s worker

# 6. Enable GPUaaS
POST /gpuaas/enable?controller_node_id=1
# → Activates GPU time-slicing
```

---

### Workflow 2: Create Customer Pool

```bash
# 1. Create pool for Sunlink
POST /gpuaas/pool/create
{
  "gpuaas_id": 1,
  "pool": {
    "pool_name": "sunlink-image-enhancement",
    "security_level": "medium",
    "sharing_ratio": 4,
    "time_quantum_in_sec": 5,
    "attach_gpu_ids": ["GPU-abc123", "GPU-xyz789"]
  }
}
# → Returns pool_id: 42

# 2. Verify pool status
GET /gpuaas/pools/all
# → Check pool_id 42 status = "active"

# 3. Deploy inference workload (via kubectl or Hosted.AI user API)
# 4. Expose service
GET /gpuaas/1/exposed-services?team_id=sunlink
# → Get service endpoint URL
```

---

### Workflow 3: Monitor Node Health

```bash
# 1. Check node status
GET /gpuaas/node/123
# → Check initialize_state_status_code, k8s_join_state_status_code

# 2. Test SSH connectivity
GET /gpuaas/node/test_conn?gpuaas_node_id=123

# 3. View recent logs
GET /gpuaas/node/123/logs?page=1&itemsPerPage=50

# 4. Check GPU assignment status
GET /gpuaas/node/123
# → Inspect gpus[].assignment_status
```

---

## 📊 Critical Fields Reference

### Node Status Codes

| Code | Meaning |
|------|---------|
| `initialize_state_status_code: 0` | Pending initialization |
| `initialize_state_status_code: 1` | Initialized successfully |
| `k8s_join_state_status_code: 0` | Not joined to K8s |
| `k8s_join_state_status_code: 1` | Joined to K8s cluster |

### GPU Assignment Status

| Status | Meaning |
|--------|---------|
| `UNASSIGNED` | GPU available for allocation |
| `ASSIGNING` | GPU being allocated to pool |
| `ASSIGNED` | GPU active in pool |
| `UNASSIGNING` | GPU being removed from pool |
| `UNAVAILABLE` | GPU offline or error |

### Security Levels

| Level | Isolation |
|-------|-----------|
| `low` | Basic namespace isolation |
| `medium` | Pod security policies + network policies |
| `high` | Dedicated nodes + encrypted volumes |

---

## 🎯 Prompted LLC Admin Responsibilities

As **GPUaaS provider**, Prompted manages:

1. **Physical Infrastructure**
   - GPU server procurement and setup
   - Network configuration
   - Driver installation (via Ansible)

2. **Cluster Operations**
   - K8s cluster management
   - GPU node initialization
   - Pool creation and assignment

3. **Customer Onboarding**
   - Create teams (via User Panel API)
   - Provision pools per customer
   - Set billing parameters

4. **Monitoring & Maintenance**
   - Node health checks
   - Log analysis
   - GPU utilization tracking

5. **Security & Compliance**
   - Node locking during maintenance
   - Audit logging
   - Access control

---

## 🔗 Next Steps

1. **User Panel API** - How customers (Sunlink) consume GPUs
2. **operationTorque Integration** - Orchestration layer in fusion-core
3. **Billing & Metering** - Cost tracking and allocation
4. **Monitoring Dashboard** - Real-time cluster visibility

---

**Status**: Admin panel API fully documented
**Next**: Map User Panel API for Sunlink consumption
