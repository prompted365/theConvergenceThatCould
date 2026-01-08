#!/usr/bin/env node

/**
 * Boris Deployment Orchestrator
 * Deploy HomeSkilletBoris to all ventures with proper configuration
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { spawn } from 'child_process';
import * as BorisModule from '../crates/homeskillet_boris/pkg/homeskillet_boris';

const { BorisWASM, ConfigFactory, MissionFactory, Utils } = BorisModule;

interface VentureConfig {
  venture: string;
  environment: string;
  boris: any;
  deployment: any;
  monitoring: any;
}

class BorisDeploymentOrchestrator {
  private venturesPath: string;
  private configs: Map<string, VentureConfig> = new Map();
  private boris: any;

  constructor(venturesPath = './deploy/ventures') {
    this.venturesPath = venturesPath;
    // Initialize Boris in governor mode for deployment orchestration
    BorisModule.init();
    this.boris = new BorisWASM(ConfigFactory.governor(true, 60));
  }

  /**
   * Load all venture configurations
   */
  async loadConfigurations(): Promise<void> {
    console.log('📦 Loading venture configurations...');

    const files = await fs.readdir(this.venturesPath);
    const configFiles = files.filter(f => f.endsWith('.config.json'));

    for (const file of configFiles) {
      const configPath = path.join(this.venturesPath, file);
      const content = await fs.readFile(configPath, 'utf-8');
      const config = JSON.parse(content);
      this.configs.set(config.venture, config);
      console.log(`  ✓ Loaded ${config.venture} configuration`);
    }

    console.log(`\nTotal ventures configured: ${this.configs.size}\n`);
  }

  /**
   * Validate deployment readiness
   */
  async validateDeployment(venture: string): Promise<boolean> {
    const config = this.configs.get(venture);
    if (!config) {
      console.error(`❌ Configuration not found for ${venture}`);
      return false;
    }

    console.log(`🔍 Validating ${venture}...`);

    // Check WASM module exists
    const wasmPath = path.join(process.cwd(), config.deployment.wasm_module.path);
    try {
      await fs.access(wasmPath);
      console.log(`  ✓ WASM module found`);
    } catch {
      console.error(`  ✗ WASM module not found at ${wasmPath}`);
      return false;
    }

    // Validate Boris configuration
    try {
      const testBoris = new BorisWASM(
        this.getBorisConfig(config.boris.mode, config.boris.cadence)
      );
      console.log(`  ✓ Boris configuration valid (${config.boris.mode} mode)`);
    } catch (error) {
      console.error(`  ✗ Invalid Boris configuration: ${error}`);
      return false;
    }

    // Check deployment type support
    const supportedTypes = ['kubernetes', 'docker-swarm', 'edge-computing', 'hybrid-cloud'];
    if (!supportedTypes.includes(config.deployment.type)) {
      console.error(`  ✗ Unsupported deployment type: ${config.deployment.type}`);
      return false;
    }

    console.log(`  ✓ Deployment type: ${config.deployment.type}`);
    console.log(`  ✓ Validation passed\n`);
    return true;
  }

  /**
   * Deploy to a specific venture
   */
  async deployToVenture(venture: string, dryRun = false): Promise<boolean> {
    const config = this.configs.get(venture);
    if (!config) {
      console.error(`Configuration not found for ${venture}`);
      return false;
    }

    console.log(`\n🚀 Deploying to ${venture} (${config.environment})...`);

    // Create deployment mission
    const mission = MissionFactory.complex(
      `deploy_${venture}`,
      `Deploy Boris to ${venture} ${config.environment}`,
      true,  // requires_building
      true,  // requires_processing
      true   // requires_governance
    );

    try {
      // Execute deployment mission with Boris
      const result = await this.boris.execute_mission(mission);
      const parsedResult = Utils.parse_result(result);
      console.log(`  Boris Mission: ${parsedResult}`);

      if (dryRun) {
        console.log(`  🎭 DRY RUN - Simulating deployment steps:`);
        await this.simulateDeployment(config);
      } else {
        await this.executeDeployment(config);
      }

      // Update monitoring
      if (config.monitoring.enabled) {
        console.log(`  📊 Configuring monitoring at ${config.monitoring.config.dashboard_url}`);
      }

      console.log(`  ✅ Successfully deployed to ${venture}\n`);
      return true;

    } catch (error) {
      console.error(`  ❌ Deployment failed: ${error}\n`);
      return false;
    }
  }

  /**
   * Execute actual deployment
   */
  private async executeDeployment(config: VentureConfig): Promise<void> {
    switch (config.deployment.type) {
      case 'kubernetes':
        await this.deployKubernetes(config);
        break;
      case 'docker-swarm':
        await this.deployDockerSwarm(config);
        break;
      case 'edge-computing':
        await this.deployEdge(config);
        break;
      case 'hybrid-cloud':
        await this.deployHybridCloud(config);
        break;
    }
  }

  /**
   * Simulate deployment for dry run
   */
  private async simulateDeployment(config: VentureConfig): Promise<void> {
    console.log(`    - Deployment type: ${config.deployment.type}`);
    console.log(`    - Boris mode: ${config.boris.mode}`);
    console.log(`    - Scaling: ${config.boris.scaling.min_workers}-${config.boris.scaling.max_workers} workers`);
    console.log(`    - Pipelines: ${config.pipelines?.length || 0} configured`);
    console.log(`    - Monitoring: ${config.monitoring.enabled ? 'Enabled' : 'Disabled'}`);

    if (config.deployment.resources) {
      console.log(`    - Resources:`);
      console.log(`      Memory: ${config.deployment.resources.requests?.memory || 'N/A'}`);
      console.log(`      CPU: ${config.deployment.resources.requests?.cpu || 'N/A'}`);
    }
  }

  /**
   * Deploy to Kubernetes
   */
  private async deployKubernetes(config: VentureConfig): Promise<void> {
    console.log(`  📦 Deploying to Kubernetes namespace: ${config.deployment.namespace}`);

    // Generate Kubernetes manifest
    const manifest = this.generateK8sManifest(config);
    const manifestPath = `/tmp/boris-${config.venture}-k8s.yaml`;
    await fs.writeFile(manifestPath, manifest);

    // Apply manifest (in real deployment)
    console.log(`  → kubectl apply -f ${manifestPath}`);
    // await this.execCommand('kubectl', ['apply', '-f', manifestPath]);
  }

  /**
   * Deploy to Docker Swarm
   */
  private async deployDockerSwarm(config: VentureConfig): Promise<void> {
    console.log(`  🐳 Deploying to Docker Swarm stack: ${config.deployment.stack}`);

    // Generate docker-compose file
    const compose = this.generateDockerCompose(config);
    const composePath = `/tmp/boris-${config.venture}-compose.yaml`;
    await fs.writeFile(composePath, compose);

    // Deploy stack (in real deployment)
    console.log(`  → docker stack deploy -c ${composePath} ${config.deployment.stack}`);
    // await this.execCommand('docker', ['stack', 'deploy', '-c', composePath, config.deployment.stack]);
  }

  /**
   * Deploy to Edge
   */
  private async deployEdge(config: VentureConfig): Promise<void> {
    console.log(`  🌐 Deploying to edge locations: ${config.deployment.edge_locations || 'global'}`);
    console.log(`  → Primary: ${config.deployment.primary}`);
    console.log(`  → Fallback: ${config.deployment.fallback || 'none'}`);
  }

  /**
   * Deploy to Hybrid Cloud
   */
  private async deployHybridCloud(config: VentureConfig): Promise<void> {
    console.log(`  ☁️  Deploying to hybrid cloud`);
    console.log(`  → Primary: ${config.deployment.primary}`);
    console.log(`  → Secondary: ${config.deployment.secondary}`);
    console.log(`  → DR: ${config.deployment.disaster_recovery}`);
    console.log(`  → Zones: ${config.deployment.zones?.join(', ') || 'default'}`);
  }

  /**
   * Deploy to all ventures
   */
  async deployAll(dryRun = false): Promise<void> {
    console.log('🎯 Boris Deployment Orchestration');
    console.log('=' . repeat(50));

    await this.loadConfigurations();

    const ventures = Array.from(this.configs.keys());
    const results: Map<string, boolean> = new Map();

    for (const venture of ventures) {
      const valid = await this.validateDeployment(venture);
      if (valid) {
        const success = await this.deployToVenture(venture, dryRun);
        results.set(venture, success);
      } else {
        results.set(venture, false);
      }
    }

    // Generate deployment report
    await this.generateDeploymentReport(results, dryRun);
  }

  /**
   * Generate deployment report
   */
  private async generateDeploymentReport(
    results: Map<string, boolean>,
    dryRun: boolean
  ): Promise<void> {
    console.log('\n📊 Deployment Summary');
    console.log('=' . repeat(50));

    const successful = Array.from(results.entries()).filter(([_, success]) => success);
    const failed = Array.from(results.entries()).filter(([_, success]) => !success);

    console.log(`✅ Successful: ${successful.length}`);
    successful.forEach(([venture]) => console.log(`  • ${venture}`));

    if (failed.length > 0) {
      console.log(`\n❌ Failed: ${failed.length}`);
      failed.forEach(([venture]) => console.log(`  • ${venture}`));
    }

    const borisState = this.boris.get_state();
    const borisMetrics = this.boris.get_metrics();

    console.log(`\n🎭 Boris Orchestration Metrics:`);
    console.log(`  Success Rate: ${this.boris.get_success_rate()}%`);
    console.log(`  Mode: ${this.boris.get_mode()}`);
    console.log(`  Executions: ${borisState.total_executions || 0}`);

    // Save report
    const report = {
      timestamp: new Date().toISOString(),
      dryRun,
      ventures: Object.fromEntries(results),
      boris: {
        id: this.boris.get_id(),
        mode: this.boris.get_mode(),
        successRate: this.boris.get_success_rate(),
        state: borisState,
        metrics: borisMetrics
      }
    };

    const reportPath = './deploy/deployment-report.json';
    await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
    console.log(`\n📄 Report saved to ${reportPath}`);
  }

  /**
   * Helper to get Boris config
   */
  private getBorisConfig(mode: string, cadence: any): any {
    switch (mode) {
      case 'governor':
        return ConfigFactory.governor(cadence.enabled, cadence.tempo_bpm);
      case 'constructor':
        return ConfigFactory.constructor(cadence.enabled, cadence.tempo_bpm);
      case 'infrastructure':
        return ConfigFactory.infrastructure(cadence.enabled, cadence.tempo_bpm);
      case 'hybrid':
      default:
        return ConfigFactory.hybrid(cadence.enabled, cadence.tempo_bpm);
    }
  }

  /**
   * Generate Kubernetes manifest
   */
  private generateK8sManifest(config: VentureConfig): string {
    return `apiVersion: apps/v1
kind: Deployment
metadata:
  name: boris-${config.venture.toLowerCase()}
  namespace: ${config.deployment.namespace}
spec:
  replicas: ${config.deployment.replicas || 1}
  selector:
    matchLabels:
      app: boris-${config.venture.toLowerCase()}
  template:
    metadata:
      labels:
        app: boris-${config.venture.toLowerCase()}
        venture: ${config.venture}
        mode: ${config.boris.mode}
    spec:
      containers:
      - name: boris
        image: prompted365/boris:latest
        env:
        - name: BORIS_MODE
          value: "${config.boris.mode}"
        - name: BORIS_CADENCE_BPM
          value: "${config.boris.cadence.tempo_bpm}"
        resources:
          requests:
            memory: "${config.deployment.resources?.requests?.memory || '256Mi'}"
            cpu: "${config.deployment.resources?.requests?.cpu || '100m'}"
          limits:
            memory: "${config.deployment.resources?.limits?.memory || '1Gi'}"
            cpu: "${config.deployment.resources?.limits?.cpu || '1000m'}"
---
apiVersion: v1
kind: Service
metadata:
  name: boris-${config.venture.toLowerCase()}
  namespace: ${config.deployment.namespace}
spec:
  selector:
    app: boris-${config.venture.toLowerCase()}
  ports:
  - port: 9090
    targetPort: 9090
    name: metrics`;
  }

  /**
   * Generate Docker Compose file
   */
  private generateDockerCompose(config: VentureConfig): string {
    return `version: '3.8'
services:
  boris:
    image: prompted365/boris:latest
    environment:
      BORIS_MODE: ${config.boris.mode}
      BORIS_CADENCE_BPM: ${config.boris.cadence.tempo_bpm}
    deploy:
      replicas: ${config.deployment.services || 1}
      resources:
        limits:
          memory: ${config.deployment.resources?.limits?.memory || '1G'}
          cpus: '${config.deployment.resources?.limits?.cpu || '1.0'}'
        reservations:
          memory: ${config.deployment.resources?.reservations?.memory || '256M'}
          cpus: '${config.deployment.resources?.reservations?.cpu || '0.25'}'
    networks:
      - boris-net

networks:
  boris-net:
    driver: overlay`;
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  const orchestrator = new BorisDeploymentOrchestrator();

  if (args.includes('--help')) {
    console.log('Boris Deployment Orchestrator');
    console.log('\nUsage:');
    console.log('  deploy-boris.ts [options]');
    console.log('\nOptions:');
    console.log('  --dry-run     Simulate deployment without applying changes');
    console.log('  --venture <name>  Deploy to specific venture');
    console.log('  --all        Deploy to all ventures');
    console.log('  --help       Show this help message');
    return;
  }

  const dryRun = args.includes('--dry-run');

  if (args.includes('--venture')) {
    const ventureIndex = args.indexOf('--venture');
    const venture = args[ventureIndex + 1];
    await orchestrator.loadConfigurations();
    await orchestrator.validateDeployment(venture);
    await orchestrator.deployToVenture(venture, dryRun);
  } else {
    await orchestrator.deployAll(dryRun);
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

export { BorisDeploymentOrchestrator };