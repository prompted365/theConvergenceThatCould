/**
 * Context Persistence - Tracks venture context and scoping
 *
 * Stub module. Full implementation was in fusion-core.backup.
 * This provides the interface so dependent modules compile.
 */

import * as fs from 'fs';
import * as path from 'path';

/**
 * Venture is a string type. Valid ventures are defined by config files
 * in deploy/ventures/*.config.json — not hardcoded in source.
 * Use `loadVentureConfigs()` to discover available ventures at runtime.
 */
export type Venture = string;

export interface VentureConfig {
    slug: string;
    displayName: string;
    description: string;
}

/**
 * Load venture configs from deploy/ventures/ directory.
 * Returns available ventures with their display names.
 */
export function loadVentureConfigs(venturesDir?: string): VentureConfig[] {
    const dir = venturesDir || path.resolve(__dirname, '../../../deploy/ventures');

    if (!fs.existsSync(dir)) {
        console.warn(`Ventures config directory not found: ${dir}`);
        return [];
    }

    const configFiles = fs.readdirSync(dir).filter(f => f.endsWith('.config.json'));

    return configFiles.map(file => {
        const slug = file.replace('.config.json', '');
        try {
            const content = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8'));
            return {
                slug,
                displayName: content.venture || slug,
                description: content.description || '',
            };
        } catch {
            return { slug, displayName: slug, description: '' };
        }
    });
}

/**
 * Get list of venture slugs from config.
 */
export function getConfiguredVentures(venturesDir?: string): string[] {
    return loadVentureConfigs(venturesDir).map(v => v.slug);
}

export interface ContextScope {
    venture: Venture;
    phase?: string;
    actor?: string;
    project?: string;
}

export interface ContextualSignal {
    id: string;
    scope: ContextScope;
    timestamp: string;
    data: Record<string, unknown>;
}

export class ContextPersistence {
    private currentScope: ContextScope = { venture: 'global' };

    switchContext(scope: ContextScope): void {
        this.currentScope = scope;
    }

    getCurrentScope(): ContextScope {
        return this.currentScope;
    }

    async getSignalsForScope(_scope: ContextScope): Promise<ContextualSignal[]> {
        return [];
    }

    async getVentures(): Promise<string[]> {
        return getConfiguredVentures();
    }

    async getContextSummary(_scope?: ContextScope): Promise<Record<string, unknown>> {
        return { status: "stub", signals: 0 };
    }

    async getContext(_scope?: ContextScope): Promise<any> {
        return { immediate: new Map() };
    }

    async correlate(_scopes: ContextScope[]): Promise<Record<string, unknown>> {
        return { correlations: [] };
    }
}

let instance: ContextPersistence | null = null;

export function getContextPersistence(): ContextPersistence {
    if (!instance) {
        instance = new ContextPersistence();
    }
    return instance;
}
