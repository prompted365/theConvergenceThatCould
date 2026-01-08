#!/usr/bin/env node

/**
 * operationTorque CLI
 *
 * Raycast-style command interface for the terminal
 * Run with: torque
 *
 * NO DASHBOARDS. Just speed.
 */

import readline from 'readline';
import { stdin as input, stdout as output } from 'process';
import chalk from 'chalk';
import { getContextPersistence } from '../fusion-core/context/ContextPersistence';
import { getCommandPalette, Command } from './CommandPalette';

const CLEAR_LINE = '\x1b[2K\r';
const MOVE_CURSOR_UP = '\x1b[1A';

class TorqueCLI {
  private rl: readline.Interface;
  private commandPalette: any;
  private contextPersistence: any;
  private isSearchMode = false;
  private searchResults: Command[] = [];
  private selectedIndex = 0;
  private radialMode = false;

  constructor() {
    this.contextPersistence = getContextPersistence();
    this.commandPalette = getCommandPalette(this.contextPersistence);

    this.rl = readline.createInterface({
      input,
      output,
      prompt: chalk.cyan('torque> ')
    });

    this.setupEventHandlers();
    this.setupKeyHandlers();
  }

  private setupEventHandlers(): void {
    // Handle command palette events
    this.commandPalette.on('context-switched', ({ scope, summary }: any) => {
      this.showNotification(`Context: ${summary}`);
    });

    this.commandPalette.on('search-mode', ({ type }: any) => {
      this.enterSearchMode(type);
    });

    this.commandPalette.on('capture-mode', ({ type }: any) => {
      this.enterCaptureMode(type);
    });

    this.commandPalette.on('show-radial-menu', ({ menuId }: any) => {
      this.showRadialMenu(menuId);
    });

    this.commandPalette.on('correlation-results', (insights: any) => {
      this.displayCorrelations(insights);
    });

    this.commandPalette.on('command-executed', (command: Command) => {
      this.showNotification(`✓ ${command.title}`);
    });
  }

  private setupKeyHandlers(): void {
    // Raw mode for key detection
    if (input.isTTY) {
      input.setRawMode(true);
    }

    input.on('keypress', (chunk, key) => {
      if (!key) return;

      // Global hotkeys
      if (key.ctrl) {
        switch (key.name) {
          case 'c':
            this.exit();
            break;
          case 'k':
            this.enterSearchMode('all');
            break;
          case 'space':
            this.toggleCommandPalette();
            break;
          case '/':
            this.showContextSwitcher();
            break;
        }
      }

      // Navigation in search mode
      if (this.isSearchMode) {
        switch (key.name) {
          case 'up':
            this.navigateUp();
            break;
          case 'down':
            this.navigateDown();
            break;
          case 'return':
            this.selectCurrent();
            break;
          case 'escape':
            this.exitSearchMode();
            break;
          case 'tab':
            this.toggleRadialMenu();
            break;
        }
      }
    });
  }

  async start(): Promise<void> {
    this.clear();
    this.printHeader();
    this.showCurrentContext();

    // Start command loop
    this.rl.prompt();

    this.rl.on('line', async (line) => {
      const trimmed = line.trim();

      if (this.isSearchMode) {
        this.handleSearch(trimmed);
      } else if (trimmed) {
        await this.handleCommand(trimmed);
      }

      if (!this.isSearchMode) {
        this.rl.prompt();
      }
    });

    this.rl.on('close', () => {
      this.exit();
    });
  }

  private printHeader(): void {
    console.log(chalk.bold.cyan(`
╔══════════════════════════════════════╗
║       operationTorque v1.0.0         ║
║    Context-Aware Force Multiplier    ║
╚══════════════════════════════════════╝
`));
    console.log(chalk.gray('Cmd+K: Search | Tab: Radial | Cmd+/: Switch Context | Cmd+C: Exit\n'));
  }

  private async showCurrentContext(): Promise<void> {
    const context = this.commandPalette.getCurrentContext();
    const summary = await this.contextPersistence.getContextSummary(context);
    console.log(chalk.yellow(`📍 ${summary}\n`));
  }

  private toggleCommandPalette(): void {
    this.enterSearchMode('all');
  }

  private enterSearchMode(type: string): void {
    this.isSearchMode = true;
    this.searchResults = [];
    this.selectedIndex = 0;

    this.clear();
    console.log(chalk.bold.green(`🔍 Search ${type}:`));
    console.log(chalk.gray('Type to search, ↑↓ to navigate, Enter to select, Esc to cancel\n'));

    // Change prompt for search
    this.rl.setPrompt(chalk.green('> '));
    this.rl.prompt();
  }

  private exitSearchMode(): void {
    this.isSearchMode = false;
    this.searchResults = [];
    this.clear();
    this.showCurrentContext();
    this.rl.setPrompt(chalk.cyan('torque> '));
    this.rl.prompt();
  }

  private handleSearch(query: string): void {
    if (!query) {
      this.searchResults = [];
      return;
    }

    // Search commands
    this.searchResults = this.commandPalette.searchCommands(query);

    // Clear previous results
    this.clearSearchResults();

    // Display results
    this.searchResults.forEach((cmd, index) => {
      const isSelected = index === this.selectedIndex;
      const prefix = isSelected ? chalk.cyan('▶') : ' ';
      const title = isSelected ? chalk.bold.cyan(cmd.title) : cmd.title;
      const shortcut = cmd.shortcut ? chalk.gray(` [${cmd.shortcut}]`) : '';
      const description = cmd.description ? chalk.gray(` - ${cmd.description}`) : '';

      console.log(`${prefix} ${title}${shortcut}${description}`);
    });

    // Reposition cursor
    process.stdout.write(MOVE_CURSOR_UP.repeat(this.searchResults.length));
  }

  private clearSearchResults(): void {
    for (let i = 0; i < this.searchResults.length; i++) {
      process.stdout.write(MOVE_CURSOR_UP + CLEAR_LINE);
    }
  }

  private navigateUp(): void {
    if (this.selectedIndex > 0) {
      this.selectedIndex--;
      this.redrawSearchResults();
    }
  }

  private navigateDown(): void {
    if (this.selectedIndex < this.searchResults.length - 1) {
      this.selectedIndex++;
      this.redrawSearchResults();
    }
  }

  private redrawSearchResults(): void {
    // Move cursor to start of results
    process.stdout.write(MOVE_CURSOR_UP.repeat(this.searchResults.length));

    // Redraw all results
    this.searchResults.forEach((cmd, index) => {
      process.stdout.write(CLEAR_LINE);

      const isSelected = index === this.selectedIndex;
      const prefix = isSelected ? chalk.cyan('▶') : ' ';
      const title = isSelected ? chalk.bold.cyan(cmd.title) : cmd.title;
      const shortcut = cmd.shortcut ? chalk.gray(` [${cmd.shortcut}]`) : '';
      const description = cmd.description ? chalk.gray(` - ${cmd.description}`) : '';

      console.log(`${prefix} ${title}${shortcut}${description}`);
    });

    // Reposition cursor
    process.stdout.write(MOVE_CURSOR_UP.repeat(this.searchResults.length));
  }

  private async selectCurrent(): Promise<void> {
    if (this.searchResults.length > 0) {
      const selected = this.searchResults[this.selectedIndex];
      this.exitSearchMode();
      await this.commandPalette.executeCommand(selected.id);
    }
  }

  private toggleRadialMenu(): void {
    this.radialMode = !this.radialMode;
    if (this.radialMode) {
      this.showRadialMenu('main');
    } else {
      this.clear();
      this.showCurrentContext();
    }
  }

  private showRadialMenu(menuId: string): void {
    const items = this.commandPalette.getRadialMenu(menuId);

    this.clear();
    console.log(chalk.bold.magenta('\n🎯 Radial Menu\n'));

    // ASCII art radial visualization
    const center = '●';
    const radius = 10;

    // Simple text representation for now
    items.forEach((item, index) => {
      const key = index + 1;
      console.log(chalk.cyan(`  [${key}] ${item.label}`));
    });

    console.log(chalk.gray('\nPress number to select, Tab to close'));
  }

  private showContextSwitcher(): void {
    this.clear();
    console.log(chalk.bold.yellow('🔄 Switch Context:\n'));

    const contexts = [
      { key: '1', venture: 'sunlink', label: 'Sunlink - Solar sales' },
      { key: '2', venture: 'voicelens', label: 'VoiceLens - Voice analytics' },
      { key: '3', venture: 'eesystem', label: 'EESystem - Energy show' },
      { key: '4', venture: 'forge', label: 'Forge - Platform' },
      { key: '5', venture: 'ubiquity', label: 'Ubiquity - Core OS' },
      { key: '0', venture: null, label: 'Global - All ventures' }
    ];

    contexts.forEach(ctx => {
      console.log(chalk.cyan(`  [${ctx.key}] ${ctx.label}`));
    });

    console.log(chalk.gray('\nPress number to switch'));
  }

  private enterCaptureMode(type: string): void {
    this.clear();
    console.log(chalk.bold.green(`📝 Capture ${type}:\n`));

    this.rl.question(chalk.cyan('Content: '), async (content) => {
      // Create contextual signal
      const signal = {
        id: Date.now().toString(),
        scope: this.commandPalette.getCurrentContext(),
        timestamp: new Date().toISOString(),
        source: 'manual' as const,
        content: {
          type,
          text: content,
          captured_by: 'torque-cli'
        }
      };

      await this.contextPersistence.persistSignal(signal, signal.scope);
      this.showNotification(`✓ ${type} captured`);
      this.rl.prompt();
    });
  }

  private displayCorrelations(insights: any): void {
    this.clear();
    console.log(chalk.bold.blue('🔗 Correlations Found:\n'));

    if (insights.common_patterns.size > 0) {
      console.log(chalk.yellow('Common Patterns:'));
      insights.common_patterns.forEach((count: number, pattern: string) => {
        console.log(`  • ${pattern}: ${count} occurrences`);
      });
    }

    if (insights.shared_stakeholders.size > 0) {
      console.log(chalk.yellow('\nShared Stakeholders:'));
      insights.shared_stakeholders.forEach((person: string) => {
        console.log(`  • ${person}`);
      });
    }

    console.log();
    this.rl.prompt();
  }

  private async handleCommand(cmd: string): Promise<void> {
    const parts = cmd.split(' ');
    const command = parts[0];

    switch (command) {
      case 'help':
      case 'h':
        this.showHelp();
        break;
      case 'context':
      case 'ctx':
        await this.showCurrentContext();
        break;
      case 'search':
      case 's':
        this.enterSearchMode('all');
        break;
      case 'clear':
      case 'c':
        this.clear();
        break;
      case 'exit':
      case 'quit':
      case 'q':
        this.exit();
        break;
      default:
        // Try to find matching command
        const commands = this.commandPalette.searchCommands(cmd);
        if (commands.length > 0) {
          await this.commandPalette.executeCommand(commands[0].id);
        } else {
          console.log(chalk.red(`Unknown command: ${command}`));
        }
    }
  }

  private showHelp(): void {
    console.log(chalk.bold('\nCommands:'));
    console.log('  help, h         - Show this help');
    console.log('  search, s       - Enter search mode');
    console.log('  context, ctx    - Show current context');
    console.log('  clear, c        - Clear screen');
    console.log('  exit, quit, q   - Exit');
    console.log();
    console.log(chalk.bold('Hotkeys:'));
    console.log('  Cmd+K          - Quick search');
    console.log('  Cmd+/          - Switch context');
    console.log('  Tab            - Radial menu');
    console.log('  Cmd+C          - Exit');
    console.log();
  }

  private showNotification(message: string): void {
    // Save cursor position
    process.stdout.write('\x1b[s');

    // Move to top right
    process.stdout.write('\x1b[0;0H');

    // Clear line and print notification
    process.stdout.write(CLEAR_LINE);
    process.stdout.write(chalk.bgGreen.black(` ${message} `));

    // Restore cursor position
    process.stdout.write('\x1b[u');

    // Clear notification after 2 seconds
    setTimeout(() => {
      process.stdout.write('\x1b[s');
      process.stdout.write('\x1b[0;0H');
      process.stdout.write(CLEAR_LINE);
      process.stdout.write('\x1b[u');
    }, 2000);
  }

  private clear(): void {
    console.clear();
  }

  private exit(): void {
    console.log(chalk.yellow('\n👋 Torque out.'));
    this.rl.close();
    process.exit(0);
  }
}

// Run CLI
if (require.main === module) {
  const cli = new TorqueCLI();
  cli.start().catch(console.error);
}

export { TorqueCLI };