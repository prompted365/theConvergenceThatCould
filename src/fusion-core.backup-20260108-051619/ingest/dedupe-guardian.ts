import { promises as fs } from "fs";
import path from "path";
import { createHash } from "crypto";

/**
 * Dedupe Guardian
 *
 * Prevents signal corruption via duplicate processing.
 * Tracks signal fingerprints to detect duplicates.
 */

const DEDUPE_DB_PATH = path.join(process.cwd(), "src/fusion-core/logs/dedupe-db.json");

interface DedupeEntry {
    fingerprint: string;
    signal_id: string;
    first_seen: string;
    occurrences: number;
}

export class DedupeGuardian {
    private dedupeDb: Map<string, DedupeEntry>;

    constructor() {
        this.dedupeDb = new Map();
    }

    /**
     * Load dedupe database
     */
    async load(): Promise<void> {
        try {
            const data = await fs.readFile(DEDUPE_DB_PATH, "utf-8");
            const parsed = JSON.parse(data);
            this.dedupeDb = new Map(Object.entries(parsed));
        } catch (error) {
            // Database doesn't exist yet
            console.log("Dedupe database not found, initializing");
        }
    }

    /**
     * Save dedupe database
     */
    async save(): Promise<void> {
        const serialized = Object.fromEntries(this.dedupeDb);
        await fs.mkdir(path.dirname(DEDUPE_DB_PATH), { recursive: true });
        await fs.writeFile(DEDUPE_DB_PATH, JSON.stringify(serialized, null, 2));
    }

    /**
     * Generate content fingerprint
     */
    generateFingerprint(
        source: string,
        sourceId: string,
        content: string,
        participants: string[]
    ): string {
        // Create hash from normalized content
        const normalized = this.normalizeContent(content);
        const participantsStr = participants.sort().join(",");

        const hash = createHash("sha256")
            .update(`${source}:${sourceId}:${normalized}:${participantsStr}`)
            .digest("hex");

        return hash;
    }

    /**
     * Check if signal is duplicate
     * Returns: { isDuplicate: boolean, existingSignalId?: string }
     */
    async checkDuplicate(
        source: string,
        sourceId: string,
        content: string,
        participants: string[]
    ): Promise<{ isDuplicate: boolean; existingSignalId?: string }> {
        const fingerprint = this.generateFingerprint(source, sourceId, content, participants);

        const existing = this.dedupeDb.get(fingerprint);

        if (existing) {
            // Update occurrence count
            existing.occurrences++;
            this.dedupeDb.set(fingerprint, existing);
            await this.save();

            return {
                isDuplicate: true,
                existingSignalId: existing.signal_id,
            };
        }

        return { isDuplicate: false };
    }

    /**
     * Register new signal fingerprint
     */
    async registerSignal(
        source: string,
        sourceId: string,
        content: string,
        participants: string[],
        signalId: string
    ): Promise<void> {
        const fingerprint = this.generateFingerprint(source, sourceId, content, participants);

        const entry: DedupeEntry = {
            fingerprint,
            signal_id: signalId,
            first_seen: new Date().toISOString(),
            occurrences: 1,
        };

        this.dedupeDb.set(fingerprint, entry);
        await this.save();
    }

    /**
     * Normalize content for fingerprinting
     * Remove whitespace variations, timestamps, etc.
     */
    private normalizeContent(content: string): string {
        return content
            .toLowerCase()
            .replace(/\s+/g, " ") // Normalize whitespace
            .replace(/\d{4}-\d{2}-\d{2}/g, "DATE") // Replace dates
            .replace(/\d{1,2}:\d{2}/g, "TIME") // Replace times
            .trim();
    }

    /**
     * Get duplicate statistics
     */
    async getStats(): Promise<{
        total_fingerprints: number;
        duplicates_detected: number;
        most_duplicated: Array<{ signal_id: string; occurrences: number }>;
    }> {
        const entries = Array.from(this.dedupeDb.values());

        const duplicates = entries.filter(e => e.occurrences > 1);

        const mostDuplicated = entries
            .sort((a, b) => b.occurrences - a.occurrences)
            .slice(0, 10)
            .map(e => ({
                signal_id: e.signal_id,
                occurrences: e.occurrences,
            }));

        return {
            total_fingerprints: entries.length,
            duplicates_detected: duplicates.length,
            most_duplicated: mostDuplicated,
        };
    }

    /**
     * Clean old entries (>90 days)
     */
    async cleanOldEntries(): Promise<number> {
        const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;
        let removed = 0;

        this.dedupeDb.forEach((entry, fingerprint) => {
            const firstSeen = new Date(entry.first_seen).getTime();
            if (firstSeen < ninetyDaysAgo) {
                this.dedupeDb.delete(fingerprint);
                removed++;
            }
        });

        if (removed > 0) {
            await this.save();
        }

        return removed;
    }
}

// Singleton instance
let dedupeGuardianInstance: DedupeGuardian | null = null;

export async function getDedupeGuardian(): Promise<DedupeGuardian> {
    if (!dedupeGuardianInstance) {
        dedupeGuardianInstance = new DedupeGuardian();
        await dedupeGuardianInstance.load();
    }
    return dedupeGuardianInstance;
}
