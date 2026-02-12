/**
 * Debate Context Cache
 *
 * In-memory cache of campaign trail transcripts for cross-referencing
 * against live debate analysis. Loads transcript JSON from disk,
 * indexes by speaker + topic + date, and supports keyword search.
 */

import { readFile, readdir } from "fs/promises";
import { join, extname } from "path";
import type { TranscriptEntry } from "./types.js";

export class DebateContextCache {
    private entries: TranscriptEntry[] = [];
    private bySpeaker: Map<string, TranscriptEntry[]> = new Map();
    private byTopic: Map<string, TranscriptEntry[]> = new Map();

    /** Total number of cached entries */
    get size(): number {
        return this.entries.length;
    }

    /**
     * Load transcript JSON files from a directory.
     * Each file should be a JSON array of TranscriptEntry objects,
     * or a single TranscriptEntry object.
     */
    async loadTranscripts(dirPath: string): Promise<number> {
        let loaded = 0;
        let files: string[];

        try {
            files = await readdir(dirPath);
        } catch {
            console.warn(`[debate-cache] Could not read directory: ${dirPath}`);
            return 0;
        }

        for (const file of files) {
            if (extname(file) !== ".json") continue;

            try {
                const raw = await readFile(join(dirPath, file), "utf-8");
                const parsed = JSON.parse(raw);
                const items: TranscriptEntry[] = Array.isArray(parsed) ? parsed : [parsed];

                for (const entry of items) {
                    if (entry.speaker && entry.text && entry.topic) {
                        this.addEntry(entry);
                        loaded++;
                    }
                }
            } catch (err) {
                console.warn(`[debate-cache] Failed to parse ${file}:`, err);
            }
        }

        console.log(`[debate-cache] Loaded ${loaded} transcript entries from ${dirPath}`);
        return loaded;
    }

    /** Add a single entry to the cache */
    addEntry(entry: TranscriptEntry): void {
        this.entries.push(entry);

        const speakerKey = entry.speaker.toLowerCase();
        if (!this.bySpeaker.has(speakerKey)) {
            this.bySpeaker.set(speakerKey, []);
        }
        this.bySpeaker.get(speakerKey)!.push(entry);

        const topicKey = entry.topic.toLowerCase();
        if (!this.byTopic.has(topicKey)) {
            this.byTopic.set(topicKey, []);
        }
        this.byTopic.get(topicKey)!.push(entry);
    }

    /**
     * Search transcripts by keyword, optionally filtered by speaker and/or topic.
     */
    search(query: string, speaker?: string, topic?: string): TranscriptEntry[] {
        const q = query.toLowerCase();
        let pool = this.entries;

        if (speaker) {
            pool = this.bySpeaker.get(speaker.toLowerCase()) || [];
        }

        if (topic) {
            const topicEntries = new Set(
                (this.byTopic.get(topic.toLowerCase()) || []).map((e) => e),
            );
            pool = pool.filter((e) => topicEntries.has(e));
        }

        return pool.filter(
            (e) =>
                e.text.toLowerCase().includes(q) ||
                e.source.toLowerCase().includes(q),
        );
    }

    /** Get all entries for a specific topic, optionally filtered by speaker */
    getByTopic(topic: string, speaker?: string): TranscriptEntry[] {
        const entries = this.byTopic.get(topic.toLowerCase()) || [];
        if (!speaker) return entries;
        const s = speaker.toLowerCase();
        return entries.filter((e) => e.speaker.toLowerCase() === s);
    }

    /** Get all entries for a specific speaker */
    getSpeakerHistory(speaker: string): TranscriptEntry[] {
        return this.bySpeaker.get(speaker.toLowerCase()) || [];
    }

    /** Get all indexed speakers */
    getSpeakers(): string[] {
        return Array.from(this.bySpeaker.keys());
    }

    /** Get all indexed topics */
    getTopics(): string[] {
        return Array.from(this.byTopic.keys());
    }

    /** Clear all cached data */
    clear(): void {
        this.entries = [];
        this.bySpeaker.clear();
        this.byTopic.clear();
    }
}
