import { App, Plugin, PluginSettingTab, Setting, Notice, TFile, normalizePath } from 'obsidian';
import * as net from 'net';
import * as child_process from 'child_process';
import { execSync } from 'child_process';

interface CasialAutoStartupSettings {
  enableAutoStart: boolean;
  casialPath: string;
  redisHost: string;
  redisPort: number;
  startupDelay: number;
  coldStartTimeout: number;
  debugMode: boolean;
}

const DEFAULT_SETTINGS: CasialAutoStartupSettings = {
  enableAutoStart: true,
  casialPath: '/Users/breydentaylor/casial4',
  redisHost: 'localhost',
  redisPort: 6379,
  startupDelay: 1000, // 1 second delay before checking services
  coldStartTimeout: 30000, // 30 seconds for cold start
  debugMode: false
}

export default class CasialAutoStartupPlugin extends Plugin {
  settings: CasialAutoStartupSettings;
  private servicesStarting: boolean = false;
  private serviceCheckInterval: NodeJS.Timeout | null = null;
  private redisQueue: Map<string, { file: TFile, timestamp: number }> = new Map();
  private casialProcess: child_process.ChildProcess | null = null;

  async onload() {
    await this.loadSettings();
    
    console.log('Casial Auto Startup: Plugin loaded');
    
    // Register for file events after layout is ready
    this.app.workspace.onLayoutReady(() => {
      // Register events after layout is ready to avoid initial load events
      this.registerEvent(
        this.app.vault.on('create', (file) => {
          if (file instanceof TFile && file.extension === 'md') {
            this.handleFileEvent(file, 'create');
          }
        })
      );
      
      this.registerEvent(
        this.app.vault.on('modify', (file) => {
          if (file instanceof TFile && file.extension === 'md') {
            this.handleFileEvent(file, 'modify');
          }
        })
      );
    });
    
    // Add settings tab
    this.addSettingTab(new CasialAutoStartupSettingTab(this.app, this));
    
    // Add status bar item
    const statusBarItem = this.addStatusBarItem();
    statusBarItem.setText('Casial: Checking...');
    
    // Check service status periodically
    this.serviceCheckInterval = setInterval(async () => {
      const status = await this.checkServiceStatus();
      statusBarItem.setText(`Casial: ${status}`);
    }, 5000);
    
    // Initial check
    setTimeout(async () => {
      const status = await this.checkServiceStatus();
      statusBarItem.setText(`Casial: ${status}`);
    }, 1000);
  }
  
  onunload() {
    console.log('Casial Auto Startup: Plugin unloaded');
    
    // Clean up interval
    if (this.serviceCheckInterval) {
      clearInterval(this.serviceCheckInterval);
    }
    
    // Don't kill services on unload - they should continue running
  }
  
  async handleFileEvent(file: TFile, eventType: 'create' | 'modify') {
    if (!this.settings.enableAutoStart) return;
    
    if (this.settings.debugMode) {
      console.log(`Casial: ${eventType} event for ${file.path}`);
    }
    
    // Add to queue for processing
    this.redisQueue.set(file.path, { file, timestamp: Date.now() });
    
    // Check if services are running
    const servicesRunning = await this.areServicesRunning();
    
    if (!servicesRunning && !this.servicesStarting) {
      new Notice('Starting Casial services...');
      await this.startServices();
    } else if (servicesRunning) {
      // Services are running, process the queue
      await this.processQueue();
    }
  }
  
  async areServicesRunning(): Promise<boolean> {
    try {
      // Check Redis
      const redisRunning = await this.checkPort(this.settings.redisHost, this.settings.redisPort);
      if (!redisRunning) return false;
      
      // Check if Casial processes are running
      try {
        const processes = execSync('ps aux | grep -E "(autonomous-pipeline|screenpipe-bridge)" | grep -v grep', {
          encoding: 'utf8'
        });
        return processes.length > 0;
      } catch {
        return false;
      }
    } catch (error) {
      return false;
    }
  }
  
  async checkPort(host: string, port: number): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      socket.setTimeout(1000);
      
      socket.on('connect', () => {
        socket.destroy();
        resolve(true);
      });
      
      socket.on('timeout', () => {
        socket.destroy();
        resolve(false);
      });
      
      socket.on('error', () => {
        resolve(false);
      });
      
      socket.connect(port, host);
    });
  }
  
  async startServices() {
    if (this.servicesStarting) return;
    
    this.servicesStarting = true;
    
    try {
      // Start Redis if not running
      const redisRunning = await this.checkPort(this.settings.redisHost, this.settings.redisPort);
      if (!redisRunning) {
        new Notice('Starting Redis...');
        try {
          execSync('redis-server --daemonize yes', { cwd: this.settings.casialPath });
          // Wait for Redis to start
          await new Promise(resolve => setTimeout(resolve, 2000));
        } catch (error) {
          console.error('Failed to start Redis:', error);
          new Notice('Failed to start Redis. Please start it manually.');
          this.servicesStarting = false;
          return;
        }
      }
      
      // Start Casial services
      new Notice('Starting Casial autonomous pipeline...');
      
      this.casialProcess = child_process.spawn('npm', ['run', 'start:all'], {
        cwd: this.settings.casialPath,
        detached: true,
        stdio: 'ignore'
      });
      
      this.casialProcess.unref();
      
      // Wait for services to be ready
      await new Promise(resolve => setTimeout(resolve, this.settings.coldStartTimeout));
      
      // Process queued items
      await this.processQueue();
      
      new Notice('Casial services started successfully!');
    } catch (error) {
      console.error('Failed to start Casial services:', error);
      new Notice('Failed to start Casial services. Check the console for details.');
    } finally {
      this.servicesStarting = false;
    }
  }
  
  async processQueue() {
    if (this.redisQueue.size === 0) return;
    
    try {
      // Connect to Redis and push events
      const { createClient } = await import('redis');
      const redis = createClient({
        socket: {
          host: this.settings.redisHost,
          port: this.settings.redisPort
        }
      });
      
      await redis.connect();
      
      for (const [path, { file, timestamp }] of this.redisQueue) {
        const event = {
          type: 'obsidian:file:event',
          path: file.path,
          timestamp,
          vault: this.app.vault.getName(),
          content: await this.app.vault.read(file)
        };
        
        await redis.lPush('casial:obsidian:events', JSON.stringify(event));
        
        if (this.settings.debugMode) {
          console.log(`Queued event for ${path}`);
        }
      }
      
      await redis.quit();
      
      // Clear the queue
      this.redisQueue.clear();
    } catch (error) {
      console.error('Failed to process queue:', error);
    }
  }
  
  async checkServiceStatus(): Promise<string> {
    const redisRunning = await this.checkPort(this.settings.redisHost, this.settings.redisPort);
    const servicesRunning = await this.areServicesRunning();
    
    if (this.servicesStarting) {
      return 'Starting...';
    } else if (servicesRunning && redisRunning) {
      return 'Running';
    } else if (redisRunning && !servicesRunning) {
      return 'Partial';
    } else {
      return 'Stopped';
    }
  }
  
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  
  async saveSettings() {
    await this.saveData(this.settings);
  }
}

class CasialAutoStartupSettingTab extends PluginSettingTab {
  plugin: CasialAutoStartupPlugin;
  
  constructor(app: App, plugin: CasialAutoStartupPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  
  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    
    containerEl.createEl('h2', { text: 'Casial Auto Startup Settings' });
    
    new Setting(containerEl)
      .setName('Enable auto-start')
      .setDesc('Automatically start Casial services when creating/modifying notes')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.enableAutoStart)
        .onChange(async (value) => {
          this.plugin.settings.enableAutoStart = value;
          await this.plugin.saveSettings();
        })
      );
    
    new Setting(containerEl)
      .setName('Casial project path')
      .setDesc('Path to your Casial 4.0 project')
      .addText(text => text
        .setPlaceholder('/Users/breydentaylor/casial4')
        .setValue(this.plugin.settings.casialPath)
        .onChange(async (value) => {
          this.plugin.settings.casialPath = value;
          await this.plugin.saveSettings();
        })
      );
    
    new Setting(containerEl)
      .setName('Redis host')
      .setDesc('Redis server hostname')
      .addText(text => text
        .setValue(this.plugin.settings.redisHost)
        .onChange(async (value) => {
          this.plugin.settings.redisHost = value;
          await this.plugin.saveSettings();
        })
      );
    
    new Setting(containerEl)
      .setName('Redis port')
      .setDesc('Redis server port')
      .addText(text => text
        .setValue(String(this.plugin.settings.redisPort))
        .onChange(async (value) => {
          const port = parseInt(value);
          if (!isNaN(port)) {
            this.plugin.settings.redisPort = port;
            await this.plugin.saveSettings();
          }
        })
      );
    
    new Setting(containerEl)
      .setName('Cold start timeout (ms)')
      .setDesc('How long to wait for services to start')
      .addText(text => text
        .setValue(String(this.plugin.settings.coldStartTimeout))
        .onChange(async (value) => {
          const timeout = parseInt(value);
          if (!isNaN(timeout)) {
            this.plugin.settings.coldStartTimeout = timeout;
            await this.plugin.saveSettings();
          }
        })
      );
    
    new Setting(containerEl)
      .setName('Debug mode')
      .setDesc('Enable debug logging')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.debugMode)
        .onChange(async (value) => {
          this.plugin.settings.debugMode = value;
          await this.plugin.saveSettings();
        })
      );
  }
}