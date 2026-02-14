/**
 * Narrative Fusion Core - Metrics Dashboard
 * Real-time monitoring of pipeline performance
 */

class DashboardController {
    constructor() {
        this.metrics = {
            signalsProcessed: 0,
            throughput: 0,
            avgLatency: 0,
            avgCoherence: 0,
            blockedSignals: 0,
            zones: { OPENER: 0, WASTELAND: 0, MODERN_WORLD: 0, RESOLUTION: 0 },
            correlations: { total: 0, avgConfidence: 0, sum: 0 },
            fusions: { total: 0, avgSize: 0, totalSize: 0 },
            borisStrike: { audioGenerated: 0, avgSpeedup: 0, speedupSum: 0, activeWorkers: 0, throughput: 0 },
            violations: { total: 0, social: 0, prestige: 0, salience: 0 },
            alerts: { total: 0, rail: 0, rms: 0, currentCoherence: 0 },
        };

        this.events = [];
        this.maxEvents = 50;
        this.startTime = Date.now();

        this.initializeWebSocket();
        this.startUpdateLoop();
    }

    /**
     * Initialize WebSocket connection to Kafka consumer
     */
    initializeWebSocket() {
        // In production, connect to WebSocket server that consumes Kafka
        // For demo, we'll use mock data
        console.log('Initializing WebSocket connection...');

        // Mock connection for demo
        this.startMockDataGeneration();
    }

    /**
     * Start mock data generation (for demo)
     */
    startMockDataGeneration() {
        setInterval(() => {
            const eventTypes = [
                'signal_ingested',
                'zone_classified',
                'grammar_extracted',
                'correlation_detected',
                'ethical_violation',
                'audio_generated',
                'boris_strike_complete',
                'persistence_alert',
            ];

            const eventType = eventTypes[Math.floor(Math.random() * eventTypes.length)];
            this.handleEvent(this.generateMockEvent(eventType));
        }, 500 + Math.random() * 1500);  // Random interval 0.5-2s
    }

    /**
     * Generate mock event
     */
    generateMockEvent(eventType) {
        const timestamp = new Date().toISOString();
        const zones = ['OPENER', 'WASTELAND', 'MODERN_WORLD', 'RESOLUTION'];

        switch (eventType) {
            case 'signal_ingested':
                return {
                    timestamp,
                    eventType,
                    metadata: {
                        signalId: `sig-${Date.now()}`,
                        source: 'test',
                        venture: 'demo',
                    },
                    severity: 'info',
                };

            case 'zone_classified':
                return {
                    timestamp,
                    eventType,
                    metadata: {
                        signalId: `sig-${Date.now()}`,
                        zone: zones[Math.floor(Math.random() * zones.length)],
                        confidence: 0.7 + Math.random() * 0.3,
                    },
                    severity: 'info',
                };

            case 'correlation_detected':
                return {
                    timestamp,
                    eventType,
                    metadata: {
                        signal1: `sig-${Date.now()}`,
                        signal2: `sig-${Date.now() + 1}`,
                        type: 'semantic',
                        confidence: 0.7 + Math.random() * 0.3,
                    },
                    severity: 'info',
                };

            case 'ethical_violation':
                const violationTypes = ['social_manipulation', 'prestige_exploitation', 'excessive_salience'];
                return {
                    timestamp,
                    eventType,
                    metadata: {
                        signalId: `sig-${Date.now()}`,
                        violationType: violationTypes[Math.floor(Math.random() * violationTypes.length)],
                        layer: 'social',
                        remediation: 'BLOCKED',
                    },
                    severity: 'critical',
                };

            case 'audio_generated':
                return {
                    timestamp,
                    eventType,
                    metadata: {
                        signalId: `sig-${Date.now()}`,
                        zone: zones[Math.floor(Math.random() * zones.length)],
                        duration: 10 + Math.random() * 10,
                        inferenceTime: 50 + Math.random() * 150,
                        peakLevel: -6 + Math.random() * 5,
                        rmsLevel: -18 + Math.random() * 8,
                    },
                    severity: 'info',
                };

            case 'boris_strike_complete':
                return {
                    timestamp,
                    eventType,
                    metadata: {
                        numRequests: 4,
                        totalTime: 200 + Math.random() * 100,
                        throughput: 15 + Math.random() * 10,
                        speedup: 3.2 + Math.random() * 1.3,
                        numWorkers: 4,
                    },
                    severity: 'info',
                };

            case 'persistence_alert':
                const alertTypes = ['rail_divergence', 'rms_anomaly'];
                return {
                    timestamp,
                    eventType,
                    metadata: {
                        alertType: alertTypes[Math.floor(Math.random() * alertTypes.length)],
                        description: 'Metric deviation detected',
                        metrics: {
                            railEnvelope: { min: 0.7, max: 0.95, current: 0.65 + Math.random() * 0.3 },
                            rmsTrajectory: { expected: 0.421, actual: 0.420 + Math.random() * 0.1, deviation: Math.random() * 0.3 },
                        },
                    },
                    severity: 'warning',
                };

            default:
                return {
                    timestamp,
                    eventType: 'grammar_extracted',
                    metadata: {
                        signalId: `sig-${Date.now()}`,
                        grammarSections: ['SOUND_DESIGN', 'VOLUME_LAYERS', 'NARRATIVE'],
                    },
                    severity: 'info',
                };
        }
    }

    /**
     * Handle incoming event
     */
    handleEvent(event) {
        // Add to event log
        this.addEventToLog(event);

        // Update metrics based on event type
        switch (event.eventType) {
            case 'signal_ingested':
                this.metrics.signalsProcessed++;
                break;

            case 'zone_classified':
                const zone = event.metadata.zone;
                if (this.metrics.zones[zone] !== undefined) {
                    this.metrics.zones[zone]++;
                }
                // Update average coherence
                this.updateAverageCoherence(event.metadata.confidence);
                break;

            case 'correlation_detected':
                this.metrics.correlations.total++;
                this.metrics.correlations.sum += event.metadata.confidence;
                this.metrics.correlations.avgConfidence =
                    this.metrics.correlations.sum / this.metrics.correlations.total;
                break;

            case 'zone_fusion_completed':
                this.metrics.fusions.total++;
                const fusionSize = event.metadata.sourceSignals?.length || 2;
                this.metrics.fusions.totalSize += fusionSize;
                this.metrics.fusions.avgSize =
                    this.metrics.fusions.totalSize / this.metrics.fusions.total;
                break;

            case 'ethical_violation':
                this.metrics.violations.total++;
                this.metrics.blockedSignals++;
                const violationType = event.metadata.violationType;
                if (violationType === 'social_manipulation') {
                    this.metrics.violations.social++;
                } else if (violationType === 'prestige_exploitation') {
                    this.metrics.violations.prestige++;
                } else if (violationType === 'excessive_salience') {
                    this.metrics.violations.salience++;
                }
                break;

            case 'audio_generated':
                this.metrics.borisStrike.audioGenerated++;
                break;

            case 'boris_strike_complete':
                this.metrics.borisStrike.speedupSum += event.metadata.speedup || 1.0;
                this.metrics.borisStrike.avgSpeedup =
                    this.metrics.borisStrike.speedupSum / (this.metrics.borisStrike.audioGenerated || 1);
                this.metrics.borisStrike.activeWorkers = event.metadata.numWorkers || 0;
                this.metrics.borisStrike.throughput = event.metadata.throughput || 0;
                break;

            case 'persistence_alert':
                this.metrics.alerts.total++;
                const alertType = event.metadata.alertType;
                if (alertType === 'rail_divergence') {
                    this.metrics.alerts.rail++;
                } else if (alertType === 'rms_anomaly') {
                    this.metrics.alerts.rms++;
                }
                if (event.metadata.metrics?.railEnvelope?.current !== undefined) {
                    this.metrics.alerts.currentCoherence = event.metadata.metrics.railEnvelope.current;
                }
                break;
        }

        // Update throughput
        this.updateThroughput();

        // Update last event time
        document.getElementById('lastEvent').textContent = new Date().toLocaleTimeString();
    }

    /**
     * Add event to log
     */
    addEventToLog(event) {
        this.events.unshift(event);
        if (this.events.length > this.maxEvents) {
            this.events.pop();
        }

        const logContainer = document.getElementById('eventLog');
        logContainer.innerHTML = this.events.map(e => {
            const time = new Date(e.timestamp).toLocaleTimeString();
            const details = JSON.stringify(e.metadata).substring(0, 80) + '...';

            return `
                <div class="event">
                    <span class="event-timestamp">${time}</span>
                    <span class="event-type">${e.eventType}</span>
                    <span class="event-details">${details}</span>
                </div>
            `;
        }).join('');
    }

    /**
     * Update average coherence
     */
    updateAverageCoherence(coherence) {
        const currentAvg = this.metrics.avgCoherence;
        const count = this.metrics.signalsProcessed;
        this.metrics.avgCoherence = (currentAvg * (count - 1) + coherence) / count;
    }

    /**
     * Update throughput calculation
     */
    updateThroughput() {
        const elapsedSeconds = (Date.now() - this.startTime) / 1000;
        this.metrics.throughput = this.metrics.signalsProcessed / elapsedSeconds;
    }

    /**
     * Update UI with current metrics
     */
    updateUI() {
        // Pipeline metrics
        document.getElementById('signalsProcessed').textContent = this.metrics.signalsProcessed;
        document.getElementById('throughput').textContent = this.metrics.throughput.toFixed(1);
        document.getElementById('avgLatency').textContent = `${this.metrics.avgLatency.toFixed(0)}ms`;
        document.getElementById('avgCoherence').textContent = this.metrics.avgCoherence.toFixed(2);
        document.getElementById('blockedSignals').textContent = this.metrics.blockedSignals;

        // Zone distribution
        const totalZones = Object.values(this.metrics.zones).reduce((sum, val) => sum + val, 0);
        const maxZoneWidth = 100;

        for (const [zone, count] of Object.entries(this.metrics.zones)) {
            const percentage = totalZones > 0 ? (count / totalZones) * maxZoneWidth : 0;
            const barId = `bar-${zone.toLowerCase().replace('_', '')}`;
            const valId = `val-${zone.toLowerCase().replace('_', '')}`;

            const barEl = document.getElementById(barId);
            const valEl = document.getElementById(valId);

            if (barEl) barEl.style.width = `${percentage}%`;
            if (valEl) valEl.textContent = count;
        }

        // Correlation stats
        document.getElementById('totalCorrelations').textContent = this.metrics.correlations.total;
        document.getElementById('avgCorrConfidence').textContent = this.metrics.correlations.avgConfidence.toFixed(2);
        document.getElementById('fusedSignals').textContent = this.metrics.fusions.total;
        document.getElementById('avgFusionSize').textContent = this.metrics.fusions.avgSize.toFixed(1);

        // Boris Strike
        document.getElementById('audioGenerated').textContent = this.metrics.borisStrike.audioGenerated;
        document.getElementById('avgSpeedup').textContent = `${this.metrics.borisStrike.avgSpeedup.toFixed(1)}x`;
        document.getElementById('activeWorkers').textContent = this.metrics.borisStrike.activeWorkers;
        document.getElementById('audioThroughput').textContent = this.metrics.borisStrike.throughput.toFixed(1) + '/sec';

        // Ethical violations
        document.getElementById('totalViolations').textContent = this.metrics.violations.total;
        document.getElementById('socialViolations').textContent = this.metrics.violations.social;
        document.getElementById('prestigeViolations').textContent = this.metrics.violations.prestige;
        document.getElementById('salienceViolations').textContent = this.metrics.violations.salience;

        // Persistence alerts
        document.getElementById('totalAlerts').textContent = this.metrics.alerts.total;
        document.getElementById('railAlerts').textContent = this.metrics.alerts.rail;
        document.getElementById('rmsAlerts').textContent = this.metrics.alerts.rms;
        document.getElementById('currentCoherence').textContent = this.metrics.alerts.currentCoherence.toFixed(2);

        // Uptime
        const uptime = Math.floor((Date.now() - this.startTime) / 1000);
        document.getElementById('uptime').textContent = this.formatUptime(uptime);
    }

    /**
     * Format uptime
     */
    formatUptime(seconds) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;

        if (hours > 0) {
            return `${hours}h ${minutes}m ${secs}s`;
        } else if (minutes > 0) {
            return `${minutes}m ${secs}s`;
        } else {
            return `${secs}s`;
        }
    }

    /**
     * Start update loop
     */
    startUpdateLoop() {
        setInterval(() => {
            this.updateUI();
        }, 100);  // Update UI every 100ms
    }
}

// Initialize dashboard
const dashboard = new DashboardController();

console.log('📊 Narrative Fusion Core Dashboard loaded');
console.log('🔴 LIVE monitoring active');
