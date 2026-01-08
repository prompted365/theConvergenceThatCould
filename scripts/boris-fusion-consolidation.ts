#!/usr/bin/env node

/**
 * Boris-Orchestrated Fusion Core Consolidation
 *
 * Using HomeSkilletBoris to parallelize the consolidation of two fusion-core implementations
 * This is Boris in CONSTRUCTOR mode - building the unified architecture
 *
 * Chief Boris Conductor: Homeskillet
 */

import { BorisPipelineExecutor } from '../src/registry/BorisPipelineExecutor';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createHash } from 'crypto';

interface FusionFile {
  path: string;
  content: string;
  hash: string;
  category: 'shared' | 'unique-main' | 'unique-meetgeek';
}

interface ConsolidationPlan {
  shared: FusionFile[];
  mainOnly: FusionFile[];
  meetgeekOnly: FusionFile[];
  conflicts: Array<{
    file: string;
    mainHash: string;
    meetgeekHash: string;
    resolution: 'use-main' | 'use-meetgeek' | 'merge';
  }>;
}

class BorisFusionConsolidator {
  private borisExecutor: BorisPipelineExecutor;
  private mainFusionPath = '/Users/breydentaylor/operationTorque/src/fusion-core';
  private meetgeekFusionPath = '/Users/breydentaylor/operationTorque/meetgeek-mcp-torque/src/fusion-core';
  private consolidatedPath = '/Users/breydentaylor/operationTorque/src/fusion-core-unified';

  constructor() {
    // Initialize Boris in CONSTRUCTOR mode for building
    this.borisExecutor = new BorisPipelineExecutor(
      path.join(process.cwd(), 'pipelines'),
      'constructor'
    );

    console.log(`
╔══════════════════════════════════════════════╗
║     🎭 Boris Fusion Consolidation Engine 🎭    ║
║         Mode: CONSTRUCTOR (Building)          ║
║      Musical Cadence: 140 BPM (Fast Build)    ║
╚══════════════════════════════════════════════╝
    `);
  }

  /**
   * Main orchestration - runs everything in parallel where possible
   */
  async orchestrateConsolidation(): Promise<void> {
    console.log('\n🚀 Starting Boris-orchestrated consolidation...\n');

    // Phase 1: Parallel directory analysis
    console.log('📊 Phase 1: Parallel Directory Analysis');
    const [mainFiles, meetgeekFiles] = await Promise.all([
      this.analyzeDirectory(this.mainFusionPath, 'main'),
      this.analyzeDirectory(this.meetgeekFusionPath, 'meetgeek')
    ]);

    console.log(`  ✓ Main fusion-core: ${mainFiles.length} files`);
    console.log(`  ✓ Meetgeek fusion-core: ${meetgeekFiles.length} files`);

    // Phase 2: Build consolidation plan
    console.log('\n📋 Phase 2: Building Consolidation Plan');
    const plan = await this.buildConsolidationPlan(mainFiles, meetgeekFiles);

    console.log(`  ✓ Shared files: ${plan.shared.length}`);
    console.log(`  ✓ Main-only files: ${plan.mainOnly.length}`);
    console.log(`  ✓ Meetgeek-only files: ${plan.meetgeekOnly.length}`);
    console.log(`  ✓ Conflicts to resolve: ${plan.conflicts.length}`);

    // Phase 3: Parallel file operations
    console.log('\n🔧 Phase 3: Parallel Consolidation (Boris Multi-Agent Mode)');

    // Create multiple Boris missions for parallel execution
    const consolidationTasks = [
      this.copySharedFiles(plan.shared),
      this.copyMainOnlyFiles(plan.mainOnly),
      this.copyMeetgeekOnlyFiles(plan.meetgeekOnly),
      this.resolveConflicts(plan.conflicts)
    ];

    // Execute all in parallel with Boris orchestration
    await Promise.all(consolidationTasks);

    // Phase 4: Generate unified structure
    console.log('\n🏗️ Phase 4: Generating Unified Structure');
    await this.generateUnifiedStructure();

    // Phase 5: Cleanup and migration script
    console.log('\n🧹 Phase 5: Creating Migration Script');
    await this.createMigrationScript();

    console.log('\n✨ Boris consolidation complete! Unified fusion-core ready.');
    console.log(`📍 Location: ${this.consolidatedPath}`);
  }

  /**
   * Analyze a directory and hash all files
   */
  private async analyzeDirectory(dirPath: string, source: string): Promise<FusionFile[]> {
    const files: FusionFile[] = [];

    const walkDir = async (currentPath: string, basePath: string): Promise<void> => {
      const entries = await fs.readdir(currentPath, { withFileTypes: true });

      // Process in parallel batches
      const promises = entries.map(async (entry) => {
        const fullPath = path.join(currentPath, entry.name);
        const relativePath = path.relative(basePath, fullPath);

        if (entry.isDirectory() && entry.name !== 'node_modules') {
          await walkDir(fullPath, basePath);
        } else if (entry.isFile() && entry.name.endsWith('.ts')) {
          const content = await fs.readFile(fullPath, 'utf-8');
          const hash = createHash('sha256').update(content).digest('hex');

          files.push({
            path: relativePath,
            content,
            hash,
            category: 'unique-' + source as any
          });
        }
      });

      await Promise.all(promises);
    };

    try {
      await walkDir(dirPath, dirPath);
    } catch (error) {
      console.log(`  ⚠️ Directory not found or error: ${dirPath}`);
    }

    return files;
  }

  /**
   * Build a plan for consolidation
   */
  private async buildConsolidationPlan(
    mainFiles: FusionFile[],
    meetgeekFiles: FusionFile[]
  ): Promise<ConsolidationPlan> {
    const plan: ConsolidationPlan = {
      shared: [],
      mainOnly: [],
      meetgeekOnly: [],
      conflicts: []
    };

    // Create maps for quick lookup
    const mainMap = new Map(mainFiles.map(f => [f.path, f]));
    const meetgeekMap = new Map(meetgeekFiles.map(f => [f.path, f]));

    // Process main files
    for (const mainFile of mainFiles) {
      const meetgeekFile = meetgeekMap.get(mainFile.path);

      if (meetgeekFile) {
        if (mainFile.hash === meetgeekFile.hash) {
          // Identical files
          mainFile.category = 'shared';
          plan.shared.push(mainFile);
        } else {
          // Conflict - files exist in both but different
          plan.conflicts.push({
            file: mainFile.path,
            mainHash: mainFile.hash,
            meetgeekHash: meetgeekFile.hash,
            resolution: this.determineResolution(mainFile.path)
          });
        }
      } else {
        // Only in main
        mainFile.category = 'unique-main';
        plan.mainOnly.push(mainFile);
      }
    }

    // Process meetgeek-only files
    for (const meetgeekFile of meetgeekFiles) {
      if (!mainMap.has(meetgeekFile.path)) {
        meetgeekFile.category = 'unique-meetgeek';
        plan.meetgeekOnly.push(meetgeekFile);
      }
    }

    return plan;
  }

  /**
   * Determine resolution strategy for conflicts
   */
  private determineResolution(filePath: string): 'use-main' | 'use-meetgeek' | 'merge' {
    // Main fusion-core is more complete, so prefer it for most files
    if (filePath.includes('automate/')) {
      // Meetgeek has the automate implementations
      return 'use-meetgeek';
    }
    // Default to main since it has more modules
    return 'use-main';
  }

  /**
   * Copy shared files (identical in both)
   */
  private async copySharedFiles(files: FusionFile[]): Promise<void> {
    console.log(`  🔄 Copying ${files.length} shared files...`);

    const copyTasks = files.map(async (file) => {
      const destPath = path.join(this.consolidatedPath, file.path);
      await fs.mkdir(path.dirname(destPath), { recursive: true });
      await fs.writeFile(destPath, file.content);
    });

    await Promise.all(copyTasks);
    console.log(`  ✓ Shared files copied`);
  }

  /**
   * Copy main-only files
   */
  private async copyMainOnlyFiles(files: FusionFile[]): Promise<void> {
    console.log(`  📁 Copying ${files.length} main-only files...`);

    const copyTasks = files.map(async (file) => {
      const destPath = path.join(this.consolidatedPath, file.path);
      await fs.mkdir(path.dirname(destPath), { recursive: true });
      await fs.writeFile(destPath, file.content);
    });

    await Promise.all(copyTasks);
    console.log(`  ✓ Main-only files copied`);
  }

  /**
   * Copy meetgeek-only files
   */
  private async copyMeetgeekOnlyFiles(files: FusionFile[]): Promise<void> {
    console.log(`  📂 Copying ${files.length} meetgeek-only files...`);

    const copyTasks = files.map(async (file) => {
      const destPath = path.join(this.consolidatedPath, file.path);
      await fs.mkdir(path.dirname(destPath), { recursive: true });
      await fs.writeFile(destPath, file.content);
    });

    await Promise.all(copyTasks);
    console.log(`  ✓ Meetgeek-only files copied`);
  }

  /**
   * Resolve conflicts based on strategy
   */
  private async resolveConflicts(conflicts: ConsolidationPlan['conflicts']): Promise<void> {
    console.log(`  ⚡ Resolving ${conflicts.length} conflicts...`);

    const resolveTasks = conflicts.map(async (conflict) => {
      const sourcePath = conflict.resolution === 'use-main'
        ? path.join(this.mainFusionPath, conflict.file)
        : path.join(this.meetgeekFusionPath, conflict.file);

      const destPath = path.join(this.consolidatedPath, conflict.file);
      await fs.mkdir(path.dirname(destPath), { recursive: true });

      const content = await fs.readFile(sourcePath, 'utf-8');
      await fs.writeFile(destPath, content);

      console.log(`    • ${conflict.file}: ${conflict.resolution}`);
    });

    await Promise.all(resolveTasks);
    console.log(`  ✓ Conflicts resolved`);
  }

  /**
   * Generate unified structure with proper exports
   */
  private async generateUnifiedStructure(): Promise<void> {
    // Create index.ts that exports everything
    const indexContent = `/**
 * Unified Fusion Core
 *
 * Consolidated from main and meetgeek implementations
 * Orchestrated by Boris in CONSTRUCTOR mode
 */

// Core exports
export * from './fusion-core';
export * from './types/fusion-core';

// Context system (new)
export * from './context/ContextPersistence';

// Automate exports
export * from './automate/action-router';
export * from './automate/digest-generator';

// Ingest exports
export * from './ingest/raw-logger';
export * from './ingest/dedupe-guardian';

// Classification exports
export * from './classify/signal-evaluator';

// Anchor exports
export * from './anchors/actor-graph';
export * from './anchors/pattern-anchors';

console.log('🎭 Fusion Core initialized with Boris orchestration');
`;

    await fs.writeFile(
      path.join(this.consolidatedPath, 'index.ts'),
      indexContent
    );

    console.log('  ✓ Generated unified index.ts');
  }

  /**
   * Create migration script for easy cutover
   */
  private async createMigrationScript(): Promise<void> {
    const migrationScript = `#!/bin/bash

# Fusion Core Migration Script
# Generated by Boris Consolidation

echo "🎭 Starting fusion-core migration..."

# Backup existing
echo "📦 Backing up existing fusion-core..."
mv src/fusion-core src/fusion-core.backup-$(date +%Y%m%d-%H%M%S)

# Move unified to main location
echo "🔄 Installing unified fusion-core..."
mv src/fusion-core-unified src/fusion-core

# Remove old meetgeek version
echo "🧹 Removing duplicate meetgeek version..."
rm -rf meetgeek-mcp-torque/src/fusion-core

# Update imports
echo "📝 Updating import paths..."
find src -type f -name "*.ts" -exec sed -i '' 's|meetgeek-mcp-torque/src/fusion-core|fusion-core|g' {} +

echo "✅ Migration complete!"
echo "🎭 Boris consolidation successful - unified fusion-core active"
`;

    await fs.writeFile(
      path.join(process.cwd(), 'migrate-fusion-core.sh'),
      migrationScript
    );

    await fs.chmod(path.join(process.cwd(), 'migrate-fusion-core.sh'), '755');

    console.log('  ✓ Created migration script: migrate-fusion-core.sh');
  }
}

// Run the consolidation
if (require.main === module) {
  const consolidator = new BorisFusionConsolidator();
  consolidator.orchestrateConsolidation().catch(console.error);
}

export { BorisFusionConsolidator };