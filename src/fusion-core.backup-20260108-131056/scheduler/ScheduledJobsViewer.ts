/**
 * Scheduled Jobs Viewer for operationTorque
 *
 * A unified viewport into all scheduled processes, streams, and fusion operations.
 * Combines Sankey-style flow visualization with DaisyDisk-esque radial representation
 * using ASCII art for pure text-based, keyboard-driven interaction.
 *
 * NO DASHBOARDS - just pure command-driven visibility.
 */

import { EventEmitter } from 'events';
import { exec } from 'child_process';
import { promisify } from 'util';
import { readFile, readdir } from 'fs/promises';
import path from 'path';

const execAsync = promisify(exec);

// Job status types
export type JobStatus = 'running' | 'scheduled' | 'completed' | 'failed' | 'idle';

// Stream flow types
export type StreamFlow = {
  source: string;
  target: string;
  volume: number;  // signals per minute
  lastActive: Date;
};

export interface ScheduledJob {
  id: string;
  name: string;
  schedule: string;  // cron expression
  nextRun: Date;
  lastRun?: Date;
  lastStatus?: JobStatus;
  lastDuration?: number;  // milliseconds
  command: string;
  logFile?: string;
  stats?: Record<string, any>;
}

export interface StreamHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'offline';
  signalsPerMinute: number;
  lastSignal: Date;
  errorRate: number;
  latency: number;  // ms
}

export interface ProcessInfo {
  pid: number;
  name: string;
  cpu: number;  // percentage
  memory: number;  // MB
  uptime: number;  // seconds
  threads: number;
}

export class ScheduledJobsViewer extends EventEmitter {
  private jobs: Map<string, ScheduledJob> = new Map();
  private streams: Map<string, StreamHealth> = new Map();
  private flows: StreamFlow[] = [];
  private processes: Map<number, ProcessInfo> = new Map();
  private logsDir = '/Users/breydentaylor/operationTorque/logs';

  constructor() {
    super();
    this.initializeKnownJobs();
    this.initializeStreams();
  }

  /**
   * Initialize known scheduled jobs
   */
  private initializeKnownJobs(): void {
    // EESystem Podcast Weekly
    this.jobs.set('eesystem-weekly', {
      id: 'eesystem-weekly',
      name: 'EESystem Podcast RSS Sync',
      schedule: '0 11 * * 4',  // Thursday 11 AM EDT
      nextRun: this.getNextThursday11AM(),
      command: '/Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh',
      logFile: 'eesystem-cron.log'
    });

    // Daily correlation sweep (hypothetical)
    this.jobs.set('correlation-daily', {
      id: 'correlation-daily',
      name: 'Daily Cross-Stream Correlation',
      schedule: '0 2 * * *',  // 2 AM daily
      nextRun: this.getNext2AM(),
      command: 'npx ts-node src/fusion-core/correlate/daily-sweep.ts',
      logFile: 'correlation-daily.log'
    });

    // Pattern detection weekly (hypothetical)
    this.jobs.set('patterns-weekly', {
      id: 'patterns-weekly',
      name: 'Weekly Pattern Analysis',
      schedule: '0 3 * * 1',  // Monday 3 AM
      nextRun: this.getNextMonday3AM(),
      command: 'npx ts-node src/fusion-core/patterns/weekly-analysis.ts',
      logFile: 'patterns-weekly.log'
    });
  }

  /**
   * Initialize stream health monitors
   */
  private initializeStreams(): void {
    const streamNames = [
      'meetgeek',
      'screenpipe',
      'filesystem',
      'github',
      'eesystem-podcast'
    ];

    streamNames.forEach(name => {
      this.streams.set(name, {
        name,
        status: 'idle' as any,
        signalsPerMinute: 0,
        lastSignal: new Date(),
        errorRate: 0,
        latency: 0
      });
    });
  }

  /**
   * Get all scheduled jobs
   */
  async getScheduledJobs(): Promise<ScheduledJob[]> {
    // Check crontab for actual jobs
    try {
      const { stdout } = await execAsync('crontab -l 2>/dev/null');
      const lines = stdout.split('\n').filter(line =>
        line && !line.startsWith('#') && line.includes('operationTorque')
      );

      // Update job statuses from crontab
      for (const line of lines) {
        const parts = line.split(' ');
        if (parts.length >= 6) {
          const schedule = parts.slice(0, 5).join(' ');
          const command = parts.slice(5).join(' ');

          // Try to match with known jobs
          for (const [id, job] of this.jobs) {
            if (command.includes(job.command)) {
              job.schedule = schedule;
            }
          }
        }
      }
    } catch (error) {
      // No crontab or error reading it
    }

    // Load last run results
    await this.loadLastResults();

    return Array.from(this.jobs.values());
  }

  /**
   * Load last run results from log files
   */
  private async loadLastResults(): Promise<void> {
    for (const [id, job] of this.jobs) {
      if (job.logFile) {
        try {
          // Check for result JSON files
          const resultFile = path.join(this.logsDir, `${id}-latest-result.json`);
          const result = JSON.parse(await readFile(resultFile, 'utf-8'));

          job.lastRun = new Date(result.timestamp);
          job.lastStatus = result.status === 'success' ? 'completed' : 'failed';
          job.stats = result.stats;
        } catch {
          // No result file yet
        }

        // Check log file for status
        try {
          const logPath = path.join(this.logsDir, job.logFile);
          const logContent = await readFile(logPath, 'utf-8');
          const lines = logContent.split('\n').slice(-100);  // Last 100 lines

          // Extract last run time
          const timestampRegex = /\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]/;
          for (let i = lines.length - 1; i >= 0; i--) {
            const match = lines[i].match(timestampRegex);
            if (match) {
              job.lastRun = new Date(match[1]);
              break;
            }
          }

          // Check for success/failure
          const lastLines = lines.slice(-10).join('\n');
          if (lastLines.includes('completed successfully')) {
            job.lastStatus = 'completed';
          } else if (lastLines.includes('ERROR') || lastLines.includes('failed')) {
            job.lastStatus = 'failed';
          }
        } catch {
          // Log file doesn't exist yet
        }
      }
    }
  }

  /**
   * Get stream health status
   */
  async getStreamHealth(): Promise<StreamHealth[]> {
    // In a real implementation, this would query each adapter
    // For now, return mock data with realistic patterns

    const now = new Date();

    // Simulate stream activity
    this.streams.get('meetgeek')!.status = 'healthy';
    this.streams.get('meetgeek')!.signalsPerMinute = Math.random() * 5;
    this.streams.get('meetgeek')!.lastSignal = new Date(now.getTime() - Math.random() * 3600000);

    this.streams.get('screenpipe')!.status = 'healthy';
    this.streams.get('screenpipe')!.signalsPerMinute = Math.random() * 50;
    this.streams.get('screenpipe')!.lastSignal = new Date(now.getTime() - Math.random() * 60000);

    this.streams.get('filesystem')!.status = 'healthy';
    this.streams.get('filesystem')!.signalsPerMinute = Math.random() * 10;
    this.streams.get('filesystem')!.lastSignal = new Date(now.getTime() - Math.random() * 300000);

    this.streams.get('github')!.status = Math.random() > 0.1 ? 'healthy' : 'degraded';
    this.streams.get('github')!.signalsPerMinute = Math.random() * 2;
    this.streams.get('github')!.lastSignal = new Date(now.getTime() - Math.random() * 7200000);

    this.streams.get('eesystem-podcast')!.status = 'idle';
    this.streams.get('eesystem-podcast')!.signalsPerMinute = 0;
    this.streams.get('eesystem-podcast')!.lastSignal = this.jobs.get('eesystem-weekly')!.lastRun || new Date(now.getTime() - 86400000 * 3);

    return Array.from(this.streams.values());
  }

  /**
   * Get flow visualization data (Sankey-style)
   */
  async getFlowVisualization(): Promise<string> {
    const flows = await this.calculateFlows();

    // ASCII art Sankey diagram
    const diagram = `
╔══════════════════════════════════════════════════════════════════════════════╗
║                         SIGNAL FLOW VISUALIZATION                             ║
╠══════════════════════════════════════════════════════════════════════════════╣
║                                                                                ║
║  INPUTS                    FUSION CORE                    OUTPUTS             ║
║                                                                                ║
║  MeetGeek    ━━━━━━━┓                           ┏━━━━━━> Context Persistence  ║
║                      ┃                           ┃                            ║
║  Screenpipe  ═══════╬═══> Correlation  ═════════╬═════> Unified Timeline     ║
║                      ┃     Engine               ┃                            ║
║  Filesystem  ───────╫                           ┣─────> Pattern Library      ║
║                      ┃                           ┃                            ║
║  GitHub      ·······╫···> Deduplication ········┫·····> Relationship Graph   ║
║                      ┃     System               ┃                            ║
║  Podcast     ━━━━━━━┛                           ┗━━━━━> Validation Gates     ║
║                                                                                ║
║  Legend: ━━━ High Volume  ═══ Medium  ─── Low  ··· Intermittent              ║
╚══════════════════════════════════════════════════════════════════════════════╝`;

    return diagram;
  }

  /**
   * Get radial view (DaisyDisk-style)
   */
  async getRadialView(): Promise<string> {
    const jobs = await this.getScheduledJobs();
    const streams = await this.getStreamHealth();

    // ASCII art radial/circular view
    const radial = `
                        ╭──────────────────────╮
                        │   SCHEDULED JOBS     │
                        │      HUB (11h)       │
                        ╰──────────────────────╯
                                 │
            ╭────────────────────┼────────────────────╮
            │                    │                    │
    ╭───────▼───────╮    ╭──────▼──────╮    ╭───────▼───────╮
    │   Podcast     │    │ Correlation │    │   Patterns    │
    │  Thu 11:00    │    │ Daily 02:00 │    │  Mon 03:00    │
    │   [${jobs.find(j => j.id === 'eesystem-weekly')?.lastStatus || 'idle'}]    │    │   [${jobs.find(j => j.id === 'correlation-daily')?.lastStatus || 'idle'}]   │    │   [${jobs.find(j => j.id === 'patterns-weekly')?.lastStatus || 'idle'}]    │
    ╰───────────────╯    ╰─────────────╯    ╰───────────────╯
            │                    │                    │
            ╰────────────────────┼────────────────────╯
                                 │
                    ╭────────────▼────────────╮
                    │      STREAM STATUS      │
                    ├─────────────────────────┤
                    │ MeetGeek:    ${this.getStatusIcon(streams.find(s => s.name === 'meetgeek')!.status)}        │
                    │ Screenpipe:  ${this.getStatusIcon(streams.find(s => s.name === 'screenpipe')!.status)}        │
                    │ Filesystem:  ${this.getStatusIcon(streams.find(s => s.name === 'filesystem')!.status)}        │
                    │ GitHub:      ${this.getStatusIcon(streams.find(s => s.name === 'github')!.status)}        │
                    │ Podcast:     ${this.getStatusIcon(streams.find(s => s.name === 'eesystem-podcast')!.status)}        │
                    ╰─────────────────────────╯`;

    return radial;
  }

  /**
   * Get parallel ribbons view with time awareness
   */
  async getTimelineRibbonView(): Promise<string> {
    const now = new Date();
    const jobs = await this.getScheduledJobs();

    // Create timeline for next 7 days
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const currentDay = now.getDay();

    let ribbon = `
╔════════════════════════════════════════════════════════════════════════════════╗
║                           WEEKLY SCHEDULE RIBBONS                               ║
╠════════════════════════════════════════════════════════════════════════════════╣
║                                                                                  ║`;

    for (let i = 0; i < 7; i++) {
      const dayIndex = (currentDay + i) % 7;
      const dayName = days[dayIndex];
      const isToday = i === 0;

      ribbon += `
║  ${isToday ? '▶' : ' '} ${dayName}  `;

      // Check for jobs on this day
      if (dayIndex === 4) {  // Thursday
        ribbon += `━━━━[Podcast 11:00]━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`;
      } else if (dayIndex === 1) {  // Monday
        ribbon += `════════════════════════[Patterns 03:00]══════════════════════════`;
      } else {
        ribbon += `───────────────────────────────────────────────────────────────────`;
      }

      ribbon += `  ║`;
    }

    ribbon += `
║                                                                                  ║
║  Daily: ▪▪▪▪▪[Correlation 02:00]▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪▪  ║
╚════════════════════════════════════════════════════════════════════════════════╝`;

    return ribbon;
  }

  /**
   * Get unified viewport combining all visualizations
   */
  async getUnifiedViewport(): Promise<string> {
    const jobs = await this.getScheduledJobs();
    const streams = await this.getStreamHealth();
    const flow = await this.getFlowVisualization();
    const radial = await this.getRadialView();
    const ribbon = await this.getTimelineRibbonView();

    // Calculate stats
    const totalSignalsPerMinute = streams.reduce((sum, s) => sum + s.signalsPerMinute, 0);
    const activeStreams = streams.filter(s => s.status === 'healthy').length;
    const nextJob = jobs
      .filter(j => j.nextRun)
      .sort((a, b) => a.nextRun!.getTime() - b.nextRun!.getTime())[0];

    const viewport = `
╔══════════════════════════════════════════════════════════════════════════════════╗
║                        OPERATIONTORQUE SCHEDULER VIEWPORT                         ║
╠══════════════════════════════════════════════════════════════════════════════════╣
║                                                                                    ║
║  📊 CURRENT STATUS                                                                 ║
║  ├─ Active Streams: ${activeStreams}/5                                                         ║
║  ├─ Signal Rate: ${totalSignalsPerMinute.toFixed(1)} signals/min                                               ║
║  ├─ Next Job: ${nextJob ? `${nextJob.name} (${this.formatTimeUntil(nextJob.nextRun)})` : 'None scheduled'}     ║
║  └─ System Health: ${this.getOverallHealth(streams)}                                                    ║
║                                                                                    ║
${flow}

${radial}

${ribbon}

║                                                                                    ║
║  📝 RECENT ACTIVITY                                                                ║
${await this.getRecentActivity()}
║                                                                                    ║
║  ⌨️  COMMANDS                                                                       ║
║  ├─ [Space] Refresh view                                                          ║
║  ├─ [J] View job details                                                          ║
║  ├─ [S] Stream health details                                                     ║
║  ├─ [L] View latest logs                                                          ║
║  ├─ [R] Run job manually                                                          ║
║  └─ [Q] Quit viewport                                                             ║
╚══════════════════════════════════════════════════════════════════════════════════╝`;

    return viewport;
  }

  /**
   * Get recent activity from logs
   */
  private async getRecentActivity(): Promise<string> {
    let activity = '';
    const recentEvents: Array<{time: Date, message: string}> = [];

    // Check recent log files
    try {
      const files = await readdir(this.logsDir);
      const logFiles = files.filter(f => f.endsWith('.log'));

      for (const file of logFiles.slice(-3)) {  // Last 3 log files
        const content = await readFile(path.join(this.logsDir, file), 'utf-8');
        const lines = content.split('\n').slice(-5);  // Last 5 lines from each

        for (const line of lines) {
          const match = line.match(/\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\] (.+)/);
          if (match) {
            recentEvents.push({
              time: new Date(match[1]),
              message: match[2].substring(0, 50)  // Truncate long messages
            });
          }
        }
      }
    } catch {
      // No logs yet
    }

    // Sort by time and take most recent
    recentEvents.sort((a, b) => b.time.getTime() - a.time.getTime());

    for (const event of recentEvents.slice(0, 5)) {
      const timeAgo = this.formatTimeAgo(event.time);
      activity += `║  ├─ ${timeAgo.padEnd(12)} ${event.message.padEnd(55)} ║\n`;
    }

    if (recentEvents.length === 0) {
      activity += `║  └─ No recent activity                                                            ║\n`;
    }

    return activity;
  }

  // === Helper Methods ===

  private getNextThursday11AM(): Date {
    const now = new Date();
    const next = new Date();
    next.setHours(11, 0, 0, 0);

    // Find next Thursday
    const daysUntilThursday = (4 - now.getDay() + 7) % 7 || 7;
    next.setDate(now.getDate() + daysUntilThursday);

    return next;
  }

  private getNext2AM(): Date {
    const next = new Date();
    next.setHours(2, 0, 0, 0);
    if (next <= new Date()) {
      next.setDate(next.getDate() + 1);
    }
    return next;
  }

  private getNextMonday3AM(): Date {
    const now = new Date();
    const next = new Date();
    next.setHours(3, 0, 0, 0);

    // Find next Monday
    const daysUntilMonday = (1 - now.getDay() + 7) % 7 || 7;
    next.setDate(now.getDate() + daysUntilMonday);

    return next;
  }

  private async calculateFlows(): Promise<StreamFlow[]> {
    // In real implementation, this would analyze actual signal flow
    return [
      { source: 'meetgeek', target: 'correlation', volume: 5, lastActive: new Date() },
      { source: 'screenpipe', target: 'correlation', volume: 50, lastActive: new Date() },
      { source: 'filesystem', target: 'deduplication', volume: 10, lastActive: new Date() },
      { source: 'github', target: 'correlation', volume: 2, lastActive: new Date() },
      { source: 'podcast', target: 'patterns', volume: 1, lastActive: new Date() }
    ];
  }

  private getStatusIcon(status: string): string {
    switch (status) {
      case 'healthy': return '🟢';
      case 'degraded': return '🟡';
      case 'offline': return '🔴';
      case 'idle': return '⚫';
      default: return '⚪';
    }
  }

  private formatTimeUntil(date: Date): string {
    const now = new Date();
    const diff = date.getTime() - now.getTime();

    if (diff < 0) return 'overdue';

    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(hours / 24);

    if (days > 0) return `in ${days}d`;
    if (hours > 0) return `in ${hours}h`;
    return 'soon';
  }

  private formatTimeAgo(date: Date): string {
    const now = new Date();
    const diff = now.getTime() - date.getTime();

    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'just now';
  }

  private getOverallHealth(streams: StreamHealth[]): string {
    const healthyCount = streams.filter(s => s.status === 'healthy').length;
    const ratio = healthyCount / streams.length;

    if (ratio >= 0.8) return '🟢 Excellent';
    if (ratio >= 0.6) return '🟡 Good';
    if (ratio >= 0.4) return '🟠 Degraded';
    return '🔴 Critical';
  }
}

// Export singleton instance
let viewerInstance: ScheduledJobsViewer | null = null;

export function getScheduledJobsViewer(): ScheduledJobsViewer {
  if (!viewerInstance) {
    viewerInstance = new ScheduledJobsViewer();
  }
  return viewerInstance;
}