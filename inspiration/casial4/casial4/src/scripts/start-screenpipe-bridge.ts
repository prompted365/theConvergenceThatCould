#!/usr/bin/env tsx
/**
 * Start Screenpipe Context Bridge
 * Connects screen/audio activity to vault content intelligently
 */

import { ScreenpipeContextBridge } from '../pipeline/screenpipe-context-bridge';
import pino from 'pino';
import { config } from '../config';

const logger = pino({ 
  level: 'info', 
  transport: { target: 'pino-pretty' } 
});

async function main() {
  logger.info('🖥️ Starting Screenpipe Context Bridge');
  logger.info('🧠 Your screen activity will be intelligently linked to vault content');
  
  const vaultPath = config.obsidian.vaultPath || process.env.OBSIDIAN_VAULT_PATH;
  if (!vaultPath) {
    logger.error('No vault path configured. Set OBSIDIAN_VAULT_PATH in .env');
    process.exit(1);
  }
  
  // Optional custom screenpipe DB path
  const screenpipeDb = process.env.SCREENPIPE_DB_PATH;
  
  // Processing interval (default 5 minutes)
  const interval = parseInt(process.env.SCREENPIPE_INTERVAL || '5');
  
  logger.info({
    vaultPath,
    screenpipeDb: screenpipeDb || 'default',
    interval: `${interval} minutes`,
    folder: '_screenpipe'
  }, '📁 Configuration');
  
  // Create and start the bridge
  const bridge = new ScreenpipeContextBridge(vaultPath, screenpipeDb);
  
  // Event handlers
  bridge.on('started', () => {
    logger.info('✅ Screenpipe bridge active');
    logger.info('📸 Will process screen activity every ' + interval + ' minutes');
    logger.info('🔗 Strong context linking enabled - your work is connected!');
  });
  
  bridge.on('note:created', (event) => {
    logger.info({
      note: event.path,
      relatedFiles: event.activity.vaultConnections.stronglyRelated.length,
      app: event.activity.app
    }, '📝 Created context note');
  });
  
  bridge.on('error', (error) => {
    logger.error({ error }, '❌ Bridge error');
  });
  
  // Start the bridge
  await bridge.start(interval);
  
  // Graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('Stopping Screenpipe bridge...');
    await bridge.stop();
    process.exit(0);
  });
  
  process.on('SIGTERM', async () => {
    logger.info('Stopping Screenpipe bridge...');
    await bridge.stop();
    process.exit(0);
  });
  
  logger.info('🎯 Bridge running - your context is being captured!');
}

if (require.main === module) {
  main().catch((error) => {
    logger.error({ error }, 'Failed to start Screenpipe bridge');
    process.exit(1);
  });
}

export { main as startScreenpipeBridge };