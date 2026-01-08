#!/usr/bin/env node

/**
 * Boris-style Fusion Core Consolidation (Pure JS version)
 * Running in parallel with simple Node.js
 */

const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

class FusionConsolidator {
  constructor() {
    this.mainPath = path.join(__dirname, '../src/fusion-core');
    this.meetgeekPath = path.join(__dirname, '../meetgeek-mcp-torque/src/fusion-core');
    this.unifiedPath = path.join(__dirname, '../src/fusion-core-unified');

    console.log(`
╔══════════════════════════════════════════════╗
║     🎭 Fusion Core Consolidation Engine 🎭    ║
║         Parallel Execution Mode               ║
╚══════════════════════════════════════════════╝
    `);
  }

  async run() {
    console.log('\n🚀 Starting parallel consolidation...\n');

    // Phase 1: Analyze both directories in parallel
    console.log('📊 Phase 1: Parallel Directory Analysis');
    const [mainFiles, meetgeekFiles] = await Promise.all([
      this.getFiles(this.mainPath),
      this.getFiles(this.meetgeekPath)
    ]);

    console.log(`  ✓ Main fusion-core: ${mainFiles.length} files`);
    console.log(`  ✓ Meetgeek fusion-core: ${meetgeekFiles.length} files`);

    // Phase 2: Categorize files
    console.log('\n📋 Phase 2: Categorizing Files');
    const { shared, mainOnly, meetgeekOnly } = this.categorizeFiles(mainFiles, meetgeekFiles);

    console.log(`  ✓ Shared: ${shared.length}`);
    console.log(`  ✓ Main-only: ${mainOnly.length}`);
    console.log(`  ✓ Meetgeek-only: ${meetgeekOnly.length}`);

    // Phase 3: Create unified structure
    console.log('\n🔧 Phase 3: Creating Unified Structure');

    // Create base directories
    await fs.mkdir(this.unifiedPath, { recursive: true });

    // Copy all files in parallel batches
    const copyOperations = [
      ...mainOnly.map(f => this.copyFile(f, path.join(this.mainPath, f))),
      ...meetgeekOnly.map(f => this.copyFile(f, path.join(this.meetgeekPath, f))),
      ...shared.map(f => this.copyFile(f, path.join(this.mainPath, f)))
    ];

    await Promise.all(copyOperations);
    console.log(`  ✓ Copied ${copyOperations.length} files`);

    // Phase 4: Add context system
    console.log('\n🏗️ Phase 4: Adding Context System');
    await this.ensureContextSystem();

    // Phase 5: Create migration script
    console.log('\n📝 Phase 5: Creating Migration Script');
    await this.createMigrationScript();

    console.log('\n✨ Consolidation complete!');
    console.log(`📍 Unified fusion-core at: ${this.unifiedPath}`);
  }

  async getFiles(dir, baseDir = dir, files = []) {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory() && entry.name !== 'node_modules') {
          await this.getFiles(fullPath, baseDir, files);
        } else if (entry.isFile() && entry.name.endsWith('.ts')) {
          files.push(path.relative(baseDir, fullPath));
        }
      }
    } catch (error) {
      // Directory doesn't exist
    }

    return files;
  }

  categorizeFiles(mainFiles, meetgeekFiles) {
    const mainSet = new Set(mainFiles);
    const meetgeekSet = new Set(meetgeekFiles);

    const shared = [];
    const mainOnly = [];
    const meetgeekOnly = [];

    for (const file of mainFiles) {
      if (meetgeekSet.has(file)) {
        shared.push(file);
      } else {
        mainOnly.push(file);
      }
    }

    for (const file of meetgeekFiles) {
      if (!mainSet.has(file)) {
        meetgeekOnly.push(file);
      }
    }

    return { shared, mainOnly, meetgeekOnly };
  }

  async copyFile(relativePath, sourcePath) {
    const destPath = path.join(this.unifiedPath, relativePath);

    try {
      await fs.mkdir(path.dirname(destPath), { recursive: true });
      const content = await fs.readFile(sourcePath, 'utf-8');
      await fs.writeFile(destPath, content);
    } catch (error) {
      console.log(`  ⚠️ Could not copy ${relativePath}`);
    }
  }

  async ensureContextSystem() {
    // Make sure context directory exists
    const contextDir = path.join(this.unifiedPath, 'context');
    await fs.mkdir(contextDir, { recursive: true });

    // Check if ContextPersistence.ts exists
    try {
      await fs.access(path.join(contextDir, 'ContextPersistence.ts'));
      console.log('  ✓ Context system already present');
    } catch {
      // Copy from src/fusion-core/context if it exists
      try {
        const srcContext = path.join(__dirname, '../src/fusion-core/context/ContextPersistence.ts');
        const destContext = path.join(contextDir, 'ContextPersistence.ts');
        const content = await fs.readFile(srcContext, 'utf-8');
        await fs.writeFile(destContext, content);
        console.log('  ✓ Context system added');
      } catch {
        console.log('  ℹ️ Context system will be added separately');
      }
    }
  }

  async createMigrationScript() {
    const script = `#!/bin/bash

# Fusion Core Migration Script
# Generated by Boris Consolidation

echo "🎭 Starting fusion-core migration..."

# Backup existing
if [ -d "src/fusion-core" ]; then
  echo "📦 Backing up existing fusion-core..."
  mv src/fusion-core "src/fusion-core.backup-$(date +%Y%m%d-%H%M%S)"
fi

# Move unified to main location
echo "🔄 Installing unified fusion-core..."
mv src/fusion-core-unified src/fusion-core

# Remove old meetgeek version
if [ -d "meetgeek-mcp-torque/src/fusion-core" ]; then
  echo "🧹 Removing duplicate meetgeek version..."
  rm -rf meetgeek-mcp-torque/src/fusion-core
fi

# Update imports in TypeScript files
echo "📝 Updating import paths..."
find src -type f -name "*.ts" -exec grep -l "meetgeek-mcp-torque/src/fusion-core" {} \\; | while read file; do
  sed -i.bak 's|meetgeek-mcp-torque/src/fusion-core|fusion-core|g' "$file"
  rm "$file.bak"
done

echo "✅ Migration complete!"
echo "🎭 Unified fusion-core is now active"
`;

    const scriptPath = path.join(__dirname, '../migrate-fusion.sh');
    await fs.writeFile(scriptPath, script);
    await fs.chmod(scriptPath, '755');

    console.log(`  ✓ Created migration script: migrate-fusion.sh`);
  }
}

// Run it!
if (require.main === module) {
  const consolidator = new FusionConsolidator();
  consolidator.run().catch(console.error);
}