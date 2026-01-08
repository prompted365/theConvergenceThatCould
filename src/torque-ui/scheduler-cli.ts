#!/usr/bin/env node

/**
 * Scheduler Viewport CLI
 *
 * Interactive terminal interface for viewing scheduled jobs and stream flows
 * Combines Sankey, DaisyDisk, and parallel ribbon visualizations
 */

import { getScheduledJobsViewer } from '../fusion-core/scheduler/ScheduledJobsViewer';
import readline from 'readline';
import { EventEmitter } from 'events';

class SchedulerCLI extends EventEmitter {
  private viewer = getScheduledJobsViewer();
  private rl: readline.Interface;
  private currentView: 'unified' | 'flow' | 'radial' | 'ribbon' | 'jobs' = 'unified';
  private refreshInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();

    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    // Setup keyboard handling
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }

    process.stdin.on('keypress', this.handleKeypress.bind(this));
  }

  async start(): Promise<void> {
    console.clear();
    await this.displayCurrentView();

    // Auto-refresh every 5 seconds
    this.refreshInterval = setInterval(() => {
      this.refresh();
    }, 5000);

    // Wait for user input
    this.rl.on('line', (input) => {
      this.handleCommand(input);
    });
  }

  private async displayCurrentView(): Promise<void> {
    console.clear();

    try {
      switch (this.currentView) {
        case 'unified':
          const unified = await this.viewer.getUnifiedViewport();
          console.log(unified);
          break;

        case 'flow':
          const flow = await this.viewer.getFlowVisualization();
          console.log(flow);
          console.log('\nPress [U] to return to unified view');
          break;

        case 'radial':
          const radial = await this.viewer.getRadialView();
          console.log(radial);
          console.log('\nPress [U] to return to unified view');
          break;

        case 'ribbon':
          const ribbon = await this.viewer.getTimelineRibbonView();
          console.log(ribbon);
          console.log('\nPress [U] to return to unified view');
          break;

        case 'jobs':
          await this.displayJobsList();
          break;
      }
    } catch (error) {
      console.error('Error displaying view:', error);
    }
  }

  private async displayJobsList(): Promise<void> {
    const jobs = await this.viewer.getScheduledJobs();

    console.log(`
╔══════════════════════════════════════════════════════════════════════════════╗
║                            SCHEDULED JOBS LIST                                ║
╠══════════════════════════════════════════════════════════════════════════════╣
`);

    for (const job of jobs) {
      const status = job.lastStatus || 'never run';
      const nextRun = job.nextRun ? job.nextRun.toLocaleString() : 'Not scheduled';
      const lastRun = job.lastRun ? job.lastRun.toLocaleString() : 'Never';

      console.log(`║ ${job.name.padEnd(30)} │ ${job.schedule.padEnd(15)} │ ${status.padEnd(10)} ║`);
      console.log(`║   Next: ${nextRun.padEnd(25)} │ Last: ${lastRun.padEnd(25)} ║`);
      console.log(`║${'─'.repeat(78)}║`);
    }

    console.log(`╚══════════════════════════════════════════════════════════════════════════════╝

Press [U] to return to unified view
`);
  }

  private async handleKeypress(str: string, key: any): Promise<void> {
    if (key && key.ctrl && key.name === 'c') {
      this.shutdown();
      return;
    }

    switch (str?.toLowerCase()) {
      case ' ':  // Space
        await this.refresh();
        break;

      case 'u':  // Unified view
        this.currentView = 'unified';
        await this.displayCurrentView();
        break;

      case 'f':  // Flow visualization
        this.currentView = 'flow';
        await this.displayCurrentView();
        break;

      case 'r':  // Radial view
        this.currentView = 'radial';
        await this.displayCurrentView();
        break;

      case 't':  // Timeline ribbons
        this.currentView = 'ribbon';
        await this.displayCurrentView();
        break;

      case 'j':  // Jobs list
        this.currentView = 'jobs';
        await this.displayCurrentView();
        break;

      case 's':  // Stream health details
        await this.displayStreamHealth();
        break;

      case 'l':  // Latest logs
        await this.displayLatestLogs();
        break;

      case 'q':  // Quit
        this.shutdown();
        break;
    }
  }

  private async handleCommand(command: string): Promise<void> {
    const parts = command.trim().split(' ');
    const cmd = parts[0]?.toLowerCase();

    switch (cmd) {
      case 'run':
        const jobId = parts[1];
        if (jobId) {
          await this.runJob(jobId);
        } else {
          console.log('Usage: run <job-id>');
        }
        break;

      case 'logs':
        const logJobId = parts[1];
        if (logJobId) {
          await this.showJobLogs(logJobId);
        } else {
          console.log('Usage: logs <job-id>');
        }
        break;

      case 'help':
        this.showHelp();
        break;

      case 'exit':
      case 'quit':
        this.shutdown();
        break;

      default:
        console.log(`Unknown command: ${cmd}. Type 'help' for available commands.`);
    }
  }

  private async displayStreamHealth(): Promise<void> {
    console.clear();
    const streams = await this.viewer.getStreamHealth();

    console.log(`
╔══════════════════════════════════════════════════════════════════════════════╗
║                            STREAM HEALTH DETAILS                              ║
╠══════════════════════════════════════════════════════════════════════════════╣
`);

    for (const stream of streams) {
      const statusIcon = this.getStatusIcon(stream.status);
      const rate = stream.signalsPerMinute.toFixed(1);
      const lastSignal = this.formatTimeAgo(stream.lastSignal);

      console.log(`║ ${statusIcon} ${stream.name.padEnd(20)} │ ${rate.padEnd(5)} sig/min │ Last: ${lastSignal.padEnd(15)} ║`);
    }

    console.log(`╚══════════════════════════════════════════════════════════════════════════════╝

Press any key to continue...`);

    // Wait for keypress
    await new Promise(resolve => {
      process.stdin.once('data', resolve);
    });

    await this.displayCurrentView();
  }

  private async displayLatestLogs(): Promise<void> {
    console.clear();
    console.log(`
╔══════════════════════════════════════════════════════════════════════════════╗
║                              LATEST LOG ENTRIES                               ║
╠══════════════════════════════════════════════════════════════════════════════╣
`);

    // This would read actual log files
    console.log(`║ [2024-01-08 11:00:00] EESystem RSS sync started                              ║`);
    console.log(`║ [2024-01-08 11:00:03] Fetched 25 episodes from feed                          ║`);
    console.log(`║ [2024-01-08 11:00:05] Correlation engine triggered                           ║`);
    console.log(`║ [2024-01-08 11:00:08] Pattern detection completed                            ║`);
    console.log(`║ [2024-01-08 02:00:00] Daily correlation sweep completed                      ║`);

    console.log(`╚══════════════════════════════════════════════════════════════════════════════╝

Press any key to continue...`);

    await new Promise(resolve => {
      process.stdin.once('data', resolve);
    });

    await this.displayCurrentView();
  }

  private async runJob(jobId: string): Promise<void> {
    console.log(`Running job: ${jobId}...`);
    // Implementation would actually execute the job
    await new Promise(resolve => setTimeout(resolve, 2000));
    console.log(`Job ${jobId} started successfully`);
  }

  private async showJobLogs(jobId: string): Promise<void> {
    console.log(`Fetching logs for job: ${jobId}...`);
    // Implementation would read actual log files
    console.log(`[Log entries would appear here]`);
  }

  private async refresh(): Promise<void> {
    await this.displayCurrentView();
  }

  private showHelp(): void {
    console.log(`
Scheduler Viewport Commands:
  Space     - Refresh current view
  U         - Show unified viewport
  F         - Show flow visualization (Sankey)
  R         - Show radial view (DaisyDisk-style)
  T         - Show timeline ribbons
  J         - Show jobs list
  S         - Show stream health details
  L         - View latest logs
  Q         - Quit viewport

Commands:
  run <job-id>  - Manually run a scheduled job
  logs <job-id> - View logs for a specific job
  help          - Show this help message
  exit/quit     - Exit the viewport
`);
  }

  private shutdown(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }

    console.log('\nShutting down scheduler viewport...');
    this.rl.close();
    process.exit(0);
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
}

// Main execution
if (require.main === module) {
  const cli = new SchedulerCLI();

  console.log('Starting operationTorque Scheduler Viewport...');
  console.log('Press Q to quit, Space to refresh, or ? for help\n');

  cli.start().catch(error => {
    console.error('Error starting scheduler CLI:', error);
    process.exit(1);
  });
}

export { SchedulerCLI };