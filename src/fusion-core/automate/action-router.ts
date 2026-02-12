/**
 * Action Router - Routes enriched signals to appropriate actions
 *
 * Stub module. Full implementation was in fusion-core.backup.
 * This provides the interface so dependent modules compile.
 */

import { EnrichedSignal } from "../types/fusion-core.js";

export interface ActionRouter {
    routeSignal(signal: EnrichedSignal): Promise<void>;
}

let instance: ActionRouter | null = null;

export async function getActionRouter(): Promise<ActionRouter> {
    if (!instance) {
        instance = {
            async routeSignal(_signal: EnrichedSignal): Promise<void> {
                console.warn("[ActionRouter] Stub: signal routing not yet wired");
            },
        };
    }
    return instance;
}
