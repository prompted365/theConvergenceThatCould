/**
 * Persistence Window Tracker & Coupling Alert System
 *
 * Tracks rail envelope vs RMS trajectory
 * Emits alerts when coupling diverges
 */

import { NarrativeSignal, PersistenceWindow, CouplingAlert } from '../types';
import { emitTelemetry, persistenceAlert } from '../telemetry/kafka-emitter';

/**
 * Persistence Window Tracker
 * Maintains sliding windows of signals for coherence/RMS tracking
 */
export class PersistenceWindowTracker {
  private windows: PersistenceWindow[] = [];
  private maxWindows: number = 100;
  private windowDurationMs: number;

  constructor(windowDurationMs: number = 60000) {
    this.windowDurationMs = windowDurationMs;
  }

  /**
   * Add signal to current or new window
   */
  addSignal(signal: NarrativeSignal): void {
    const now = new Date();
    const currentWindow = this.getCurrentWindow(now);

    if (currentWindow) {
      currentWindow.signals.push(signal);
      this.updateWindowMetrics(currentWindow);
    } else {
      this.createNewWindow(signal, now);
    }

    // Prune old windows
    this.pruneWindows();
  }

  /**
   * Get current active window
   */
  private getCurrentWindow(now: Date): PersistenceWindow | null {
    if (this.windows.length === 0) return null;

    const latest = this.windows[this.windows.length - 1];
    const elapsed = now.getTime() - latest.startTime.getTime();

    if (elapsed < this.windowDurationMs) {
      return latest;
    }

    return null;
  }

  /**
   * Create new window
   */
  private createNewWindow(signal: NarrativeSignal, startTime: Date): void {
    const window: PersistenceWindow = {
      startTime,
      endTime: new Date(startTime.getTime() + this.windowDurationMs),
      signals: [signal],
      avgCoherence: signal.metadata.confidence,
      avgRMS: this.extractRMS(signal),
    };

    this.windows.push(window);
  }

  /**
   * Update window metrics
   */
  private updateWindowMetrics(window: PersistenceWindow): void {
    const coherences = window.signals.map(s => s.metadata.confidence);
    const rmsValues = window.signals.map(s => this.extractRMS(s));

    window.avgCoherence = this.avg(coherences);
    window.avgRMS = this.avg(rmsValues);
  }

  /**
   * Extract RMS from signal
   * This would typically analyze audio payload
   */
  private extractRMS(signal: NarrativeSignal): number {
    // For now, estimate from volume layers
    const { background, midground, foreground } = signal.grammar.volumeLayers;

    // Convert dB to linear scale and compute RMS estimate
    const bgLinear = Math.pow(10, background.level / 20);
    const mgLinear = Math.pow(10, midground.level / 20);
    const fgLinear = Math.pow(10, foreground.level / 20);

    // Weighted RMS estimate
    return (bgLinear * 0.3 + mgLinear * 0.4 + fgLinear * 0.3);
  }

  /**
   * Prune old windows
   */
  private pruneWindows(): void {
    if (this.windows.length > this.maxWindows) {
      this.windows = this.windows.slice(-this.maxWindows);
    }
  }

  /**
   * Get recent windows
   */
  getRecentWindows(count: number = 10): PersistenceWindow[] {
    return this.windows.slice(-count);
  }

  /**
   * Get coherence trajectory
   */
  getCoherenceTrajectory(count: number = 10): number[] {
    return this.getRecentWindows(count).map(w => w.avgCoherence);
  }

  /**
   * Get RMS trajectory
   */
  getRMSTrajectory(count: number = 10): number[] {
    return this.getRecentWindows(count).map(w => w.avgRMS);
  }

  private avg(arr: number[]): number {
    if (arr.length === 0) return 0;
    return arr.reduce((sum, val) => sum + val, 0) / arr.length;
  }
}

/**
 * Coupling Alert Monitor
 * Detects when rail envelope diverges from RMS trajectory
 */
export class CouplingAlertMonitor {
  private windowTracker: PersistenceWindowTracker;
  private railEnvelope: {
    min: number;
    max: number;
  };
  private alertThreshold: number;
  private alerts: CouplingAlert[] = [];
  private maxAlerts: number = 1000;

  constructor(
    windowTracker: PersistenceWindowTracker,
    railEnvelope: { min: number; max: number },
    alertThreshold: number = 0.2
  ) {
    this.windowTracker = windowTracker;
    this.railEnvelope = railEnvelope;
    this.alertThreshold = alertThreshold;
  }

  /**
   * Check for coupling divergence
   */
  async check(venture?: string): Promise<CouplingAlert[]> {
    const coherenceTrajectory = this.windowTracker.getCoherenceTrajectory();
    const rmsTrajectory = this.windowTracker.getRMSTrajectory();

    const newAlerts: CouplingAlert[] = [];

    // Check coherence rail envelope
    const currentCoherence = coherenceTrajectory[coherenceTrajectory.length - 1];
    if (currentCoherence < this.railEnvelope.min || currentCoherence > this.railEnvelope.max) {
      const alert = await this.createRailDivergenceAlert(currentCoherence, venture);
      newAlerts.push(alert);
    }

    // Check RMS trajectory anomaly
    const expectedRMS = this.predictRMS(rmsTrajectory);
    const actualRMS = rmsTrajectory[rmsTrajectory.length - 1];
    const deviation = Math.abs(actualRMS - expectedRMS) / expectedRMS;

    if (deviation > this.alertThreshold) {
      const alert = await this.createRMSAnomalyAlert(expectedRMS, actualRMS, deviation, venture);
      newAlerts.push(alert);
    }

    // Check coherence drift
    if (coherenceTrajectory.length >= 3) {
      const drift = this.calculateDrift(coherenceTrajectory);
      if (drift < -0.1) {
        const alert = await this.createCoherenceDriftAlert(drift, venture);
        newAlerts.push(alert);
      }
    }

    // Store and emit alerts
    for (const alert of newAlerts) {
      this.alerts.push(alert);
      await emitTelemetry(
        persistenceAlert(
          alert.type,
          alert.severity,
          alert.description,
          {
            railEnvelope: alert.railEnvelope,
            rmsTrajectory: alert.rmsTrajectory,
          },
          venture
        )
      );
    }

    // Prune old alerts
    this.pruneAlerts();

    return newAlerts;
  }

  /**
   * Create rail divergence alert
   */
  private async createRailDivergenceAlert(
    currentCoherence: number,
    venture?: string
  ): Promise<CouplingAlert> {
    const severity = currentCoherence < this.railEnvelope.min - 0.1 ||
                     currentCoherence > this.railEnvelope.max + 0.1
                     ? 'critical'
                     : 'warning';

    return {
      type: 'rail_divergence',
      severity,
      description: `Coherence (${currentCoherence.toFixed(2)}) outside rail envelope [${this.railEnvelope.min}, ${this.railEnvelope.max}]`,
      railEnvelope: {
        min: this.railEnvelope.min,
        max: this.railEnvelope.max,
        current: currentCoherence,
      },
      rmsTrajectory: {
        expected: 0,
        actual: 0,
        deviation: 0,
      },
      timestamp: new Date(),
      remediation: severity === 'critical'
        ? 'Pause signal ingestion and review recent correlations'
        : 'Monitor next window for recovery',
    };
  }

  /**
   * Create RMS anomaly alert
   */
  private async createRMSAnomalyAlert(
    expectedRMS: number,
    actualRMS: number,
    deviation: number,
    venture?: string
  ): Promise<CouplingAlert> {
    const severity = deviation > 0.5 ? 'critical' : 'warning';

    return {
      type: 'rms_anomaly',
      severity,
      description: `RMS trajectory deviation ${(deviation * 100).toFixed(1)}% (expected: ${expectedRMS.toFixed(3)}, actual: ${actualRMS.toFixed(3)})`,
      railEnvelope: {
        min: this.railEnvelope.min,
        max: this.railEnvelope.max,
        current: 0,
      },
      rmsTrajectory: {
        expected: expectedRMS,
        actual: actualRMS,
        deviation,
      },
      timestamp: new Date(),
      remediation: severity === 'critical'
        ? 'Check audio generation parameters and volume layers'
        : 'Continue monitoring',
    };
  }

  /**
   * Create coherence drift alert
   */
  private async createCoherenceDriftAlert(
    drift: number,
    venture?: string
  ): Promise<CouplingAlert> {
    return {
      type: 'coherence_drift',
      severity: 'warning',
      description: `Coherence drifting downward at ${(drift * 100).toFixed(1)}% per window`,
      railEnvelope: {
        min: this.railEnvelope.min,
        max: this.railEnvelope.max,
        current: 0,
      },
      rmsTrajectory: {
        expected: 0,
        actual: 0,
        deviation: 0,
      },
      timestamp: new Date(),
      remediation: 'Review correlation engine and deduplication settings',
    };
  }

  /**
   * Predict next RMS value using simple linear extrapolation
   */
  private predictRMS(trajectory: number[]): number {
    if (trajectory.length < 2) return trajectory[trajectory.length - 1] || 0;

    // Simple linear regression
    const n = Math.min(trajectory.length, 5); // Use last 5 points
    const recent = trajectory.slice(-n);

    const xMean = (n - 1) / 2;
    const yMean = recent.reduce((sum, val) => sum + val, 0) / n;

    let numerator = 0;
    let denominator = 0;

    for (let i = 0; i < n; i++) {
      numerator += (i - xMean) * (recent[i] - yMean);
      denominator += Math.pow(i - xMean, 2);
    }

    const slope = numerator / denominator;
    const intercept = yMean - slope * xMean;

    // Predict next point
    return slope * n + intercept;
  }

  /**
   * Calculate coherence drift (slope of trajectory)
   */
  private calculateDrift(trajectory: number[]): number {
    if (trajectory.length < 2) return 0;

    const recent = trajectory.slice(-5);
    const n = recent.length;
    const xMean = (n - 1) / 2;
    const yMean = recent.reduce((sum, val) => sum + val, 0) / n;

    let numerator = 0;
    let denominator = 0;

    for (let i = 0; i < n; i++) {
      numerator += (i - xMean) * (recent[i] - yMean);
      denominator += Math.pow(i - xMean, 2);
    }

    return numerator / denominator;
  }

  /**
   * Get recent alerts
   */
  getRecentAlerts(count: number = 10): CouplingAlert[] {
    return this.alerts.slice(-count);
  }

  /**
   * Get critical alerts
   */
  getCriticalAlerts(): CouplingAlert[] {
    return this.alerts.filter(a => a.severity === 'critical');
  }

  /**
   * Prune old alerts
   */
  private pruneAlerts(): void {
    if (this.alerts.length > this.maxAlerts) {
      this.alerts = this.alerts.slice(-this.maxAlerts);
    }
  }

  /**
   * Print summary
   */
  printSummary(): void {
    const recent = this.getRecentAlerts(10);
    const critical = this.getCriticalAlerts();

    console.log('\n🚨 Coupling Alert Summary');
    console.log('='.repeat(80));
    console.log(`Total Alerts: ${this.alerts.length}`);
    console.log(`Critical: ${critical.length}`);
    console.log(`Recent (last 10):`);

    for (const alert of recent) {
      const icon = alert.severity === 'critical' ? '🔴' : '⚠️';
      console.log(`  ${icon} [${alert.severity.toUpperCase()}] ${alert.type}: ${alert.description}`);
    }

    console.log('='.repeat(80));
  }
}

/**
 * Create integrated persistence monitoring system
 */
export function createPersistenceMonitoring(
  windowDurationMs: number = 60000,
  railEnvelope: { min: number; max: number } = { min: 0.7, max: 0.95 },
  alertThreshold: number = 0.2
): {
  tracker: PersistenceWindowTracker;
  monitor: CouplingAlertMonitor;
} {
  const tracker = new PersistenceWindowTracker(windowDurationMs);
  const monitor = new CouplingAlertMonitor(tracker, railEnvelope, alertThreshold);

  return { tracker, monitor };
}
