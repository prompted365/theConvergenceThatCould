#!/usr/bin/env node

/**
 * Wrapper script for pattern detection
 * Called by cron job to avoid module loading issues
 */

const { execSync } = require('child_process');
const path = require('path');

const projectRoot = path.join(__dirname, '..');
process.chdir(projectRoot);

try {
  // Use ts-node to run the TypeScript directly
  execSync('npx ts-node src/fusion-core/patterns/detect-podcast-patterns.ts', {
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'production' }
  });
  process.exit(0);
} catch (error) {
  console.error('Pattern detection failed:', error.message);
  process.exit(1);
}