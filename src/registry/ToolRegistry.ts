import fs from 'fs/promises';
import path from 'path';
import { ToolManifest, Registry, RegistryEntry } from './types';

/**
 * ToolRegistry - Central registry for tool discovery and metadata
 */
export class ToolRegistry {
  private registryPath: string;
  private registry: Registry | null = null;
  private manifestCache: Map<string, ToolManifest> = new Map();

  constructor(registryPath?: string) {
    this.registryPath = registryPath || path.join(process.cwd(), 'registry/registry.json');
  }

  /**
   * Load registry from disk
   */
  async load(): Promise<void> {
    try {
      const data = await fs.readFile(this.registryPath, 'utf-8');
      this.registry = JSON.parse(data);
    } catch (error) {
      throw new Error(`Failed to load registry from ${this.registryPath}: ${error}`);
    }
  }

  /**
   * Get all registered tools
   */
  async getAllTools(): Promise<RegistryEntry[]> {
    if (!this.registry) await this.load();
    return this.registry!.tools;
  }

  /**
   * Get tool by ID
   */
  async getTool(toolId: string): Promise<RegistryEntry | null> {
    if (!this.registry) await this.load();
    return this.registry!.tools.find(t => t.id === toolId) || null;
  }

  /**
   * Get tool manifest
   */
  async getManifest(toolId: string): Promise<ToolManifest | null> {
    // Check cache first
    if (this.manifestCache.has(toolId)) {
      return this.manifestCache.get(toolId)!;
    }

    const tool = await this.getTool(toolId);
    if (!tool) return null;

    try {
      const manifestPath = path.join(process.cwd(), tool.manifest);
      const data = await fs.readFile(manifestPath, 'utf-8');
      const manifest: ToolManifest = JSON.parse(data);

      // Cache for future use
      this.manifestCache.set(toolId, manifest);

      return manifest;
    } catch (error) {
      console.error(`Failed to load manifest for ${toolId}:`, error);
      return null;
    }
  }

  /**
   * Find tools by capability
   */
  async findByCapability(capability: string): Promise<ToolManifest[]> {
    const tools = await this.getAllTools();
    const manifests: ToolManifest[] = [];

    for (const tool of tools) {
      const manifest = await this.getManifest(tool.id);
      if (manifest && manifest.capabilities.includes(capability)) {
        manifests.push(manifest);
      }
    }

    return manifests;
  }

  /**
   * Find tools by tag
   */
  async findByTag(tag: string): Promise<ToolManifest[]> {
    const tools = await this.getAllTools();
    const manifests: ToolManifest[] = [];

    for (const tool of tools) {
      const manifest = await this.getManifest(tool.id);
      if (manifest && manifest.tags?.includes(tag)) {
        manifests.push(manifest);
      }
    }

    return manifests;
  }

  /**
   * Find tools by language
   */
  async findByLanguage(language: string): Promise<ToolManifest[]> {
    const tools = await this.getAllTools();
    const manifests: ToolManifest[] = [];

    for (const tool of tools) {
      const manifest = await this.getManifest(tool.id);
      if (manifest && manifest.runtime.language === language) {
        manifests.push(manifest);
      }
    }

    return manifests;
  }

  /**
   * Search tools by query
   */
  async search(query: string): Promise<ToolManifest[]> {
    const tools = await this.getAllTools();
    const manifests: ToolManifest[] = [];
    const lowerQuery = query.toLowerCase();

    for (const tool of tools) {
      const manifest = await this.getManifest(tool.id);
      if (!manifest) continue;

      const searchableText = [
        manifest.id,
        manifest.name,
        manifest.description,
        ...manifest.capabilities,
        ...(manifest.tags || [])
      ].join(' ').toLowerCase();

      if (searchableText.includes(lowerQuery)) {
        manifests.push(manifest);
      }
    }

    return manifests;
  }

  /**
   * Register a new tool
   */
  async register(toolPath: string, manifestPath: string): Promise<void> {
    if (!this.registry) await this.load();

    // Load and validate manifest
    const manifestData = await fs.readFile(manifestPath, 'utf-8');
    const manifest: ToolManifest = JSON.parse(manifestData);

    // Create registry entry
    const entry: RegistryEntry = {
      id: manifest.id,
      version: manifest.version,
      path: toolPath,
      manifest: manifestPath,
      registered: new Date().toISOString()
    };

    // Remove existing entry if present
    this.registry!.tools = this.registry!.tools.filter(t => t.id !== manifest.id);

    // Add new entry
    this.registry!.tools.push(entry);
    this.registry!.updated = new Date().toISOString();

    // Save registry
    await this.save();

    console.log(`✓ Registered tool: ${manifest.name} (${manifest.id}@${manifest.version})`);
  }

  /**
   * Save registry to disk
   */
  private async save(): Promise<void> {
    if (!this.registry) throw new Error('No registry loaded');

    const data = JSON.stringify(this.registry, null, 2);
    await fs.writeFile(this.registryPath, data, 'utf-8');
  }

  /**
   * Get registry metadata
   */
  async getMetadata(): Promise<Registry['metadata']> {
    if (!this.registry) await this.load();
    return this.registry!.metadata;
  }

  /**
   * Clear manifest cache
   */
  clearCache(): void {
    this.manifestCache.clear();
  }
}
