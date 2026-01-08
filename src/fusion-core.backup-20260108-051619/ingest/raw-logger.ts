import { RawSignal, EnrichedSignal } from "../types/fusion-core.js";
import { promises as fs } from "fs";
import path from "path";
import { createHash } from "crypto";

/**
 * Raw Logger - Immutable Source of Truth
 *
 * ALL data goes here. No filtering. No interpretation. Just preservation.
 * Append-only. Never delete.
 */

const RAW_LOGS_DIR = path.join(process.cwd(), "src/fusion-core/logs/raw");
const ENRICHED_LOGS_DIR = path.join(process.cwd(), "src/fusion-core/logs/enriched");

export class RawLogger {
    constructor() {
        this.ensureDirectories();
    }

    /**
     * Ensure log directories exist
     */
    private async ensureDirectories(): Promise<void> {
        await fs.mkdir(RAW_LOGS_DIR, { recursive: true });
        await fs.mkdir(ENRICHED_LOGS_DIR, { recursive: true });
    }

    /**
     * Log raw signal to immutable storage
     * Returns signal ID
     */
    async logRaw(
        source: "meetgeek" | "email" | "slack" | "manual",
        sourceId: string,
        participants: string[],
        rawData: any,
        metadata?: any
    ): Promise<string> {
        const signal: RawSignal = {
            id: this.generateSignalId(source, sourceId),
            timestamp: new Date().toISOString(),
            source,
            source_id: sourceId,
            participants,
            raw_data: rawData,
            metadata: metadata || {},
        };

        // Write to daily log file (append-only)
        const logFile = this.getDailyLogFile("raw");
        await this.appendToLog(logFile, signal);

        // Also write individual signal file for fast lookups
        const signalFile = path.join(RAW_LOGS_DIR, `${signal.id}.json`);
        await fs.writeFile(signalFile, JSON.stringify(signal, null, 2));

        return signal.id;
    }

    /**
     * Log enriched signal
     */
    async logEnriched(
        rawSignal: RawSignal,
        evaluation: any,
        processingVersion: string = "1.0.0"
    ): Promise<string> {
        const enriched: EnrichedSignal = {
            raw_id: rawSignal.id,
            raw_signal: rawSignal,
            evaluation,
            processed_at: new Date().toISOString(),
            processing_version: processingVersion,
        };

        // Write to daily enriched log
        const logFile = this.getDailyLogFile("enriched");
        await this.appendToLog(logFile, enriched);

        // Write individual enriched signal file
        const signalFile = path.join(ENRICHED_LOGS_DIR, `${rawSignal.id}.json`);
        await fs.writeFile(signalFile, JSON.stringify(enriched, null, 2));

        return rawSignal.id;
    }

    /**
     * Retrieve raw signal by ID
     */
    async getRawSignal(signalId: string): Promise<RawSignal | null> {
        try {
            const signalFile = path.join(RAW_LOGS_DIR, `${signalId}.json`);
            const data = await fs.readFile(signalFile, "utf-8");
            return JSON.parse(data);
        } catch (error) {
            return null;
        }
    }

    /**
     * Retrieve enriched signal by ID
     */
    async getEnrichedSignal(signalId: string): Promise<EnrichedSignal | null> {
        try {
            const signalFile = path.join(ENRICHED_LOGS_DIR, `${signalId}.json`);
            const data = await fs.readFile(signalFile, "utf-8");
            return JSON.parse(data);
        } catch (error) {
            return null;
        }
    }

    /**
     * Get signals by date range
     */
    async getSignalsByDateRange(
        startDate: Date,
        endDate: Date,
        type: "raw" | "enriched" = "raw"
    ): Promise<Array<RawSignal | EnrichedSignal>> {
        const signals = [];
        const dir = type === "raw" ? RAW_LOGS_DIR : ENRICHED_LOGS_DIR;

        // Read all individual signal files
        const files = await fs.readdir(dir);

        for (const file of files) {
            if (!file.endsWith(".json") || file.startsWith("daily-")) continue;

            const signalPath = path.join(dir, file);
            const data = await fs.readFile(signalPath, "utf-8");
            const signal = JSON.parse(data);

            const signalDate = new Date(signal.timestamp);
            if (signalDate >= startDate && signalDate <= endDate) {
                signals.push(signal);
            }
        }

        return signals;
    }

    /**
     * Get today's signals
     */
    async getTodaySignals(type: "raw" | "enriched" = "raw"): Promise<Array<RawSignal | EnrichedSignal>> {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        return this.getSignalsByDateRange(today, tomorrow, type);
    }

    /**
     * Search signals by participant
     */
    async getSignalsByParticipant(
        participantId: string,
        type: "raw" | "enriched" = "raw"
    ): Promise<Array<RawSignal | EnrichedSignal>> {
        const signals = [];
        const dir = type === "raw" ? RAW_LOGS_DIR : ENRICHED_LOGS_DIR;

        const files = await fs.readdir(dir);

        for (const file of files) {
            if (!file.endsWith(".json") || file.startsWith("daily-")) continue;

            const signalPath = path.join(dir, file);
            const data = await fs.readFile(signalPath, "utf-8");
            const signal = JSON.parse(data);

            const participants = type === "raw"
                ? signal.participants
                : signal.raw_signal.participants;

            if (participants.includes(participantId)) {
                signals.push(signal);
            }
        }

        return signals;
    }

    /**
     * Get log statistics
     */
    async getStats(): Promise<{
        total_raw_signals: number;
        total_enriched_signals: number;
        signals_today: number;
        signals_this_week: number;
    }> {
        const rawFiles = await fs.readdir(RAW_LOGS_DIR);
        const enrichedFiles = await fs.readdir(ENRICHED_LOGS_DIR);

        const rawSignals = rawFiles.filter(f => f.endsWith(".json") && !f.startsWith("daily-"));
        const enrichedSignals = enrichedFiles.filter(f => f.endsWith(".json") && !f.startsWith("daily-"));

        const todaySignals = await this.getTodaySignals("raw");

        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        const weekSignals = await this.getSignalsByDateRange(weekAgo, new Date(), "raw");

        return {
            total_raw_signals: rawSignals.length,
            total_enriched_signals: enrichedSignals.length,
            signals_today: todaySignals.length,
            signals_this_week: weekSignals.length,
        };
    }

    // ======= PRIVATE HELPERS =======

    /**
     * Generate deterministic signal ID
     */
    private generateSignalId(source: string, sourceId: string): string {
        const hash = createHash("sha256")
            .update(`${source}-${sourceId}`)
            .digest("hex")
            .substring(0, 16);

        return `${source}-${hash}`;
    }

    /**
     * Get daily log file path
     */
    private getDailyLogFile(type: "raw" | "enriched"): string {
        const date = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
        const dir = type === "raw" ? RAW_LOGS_DIR : ENRICHED_LOGS_DIR;
        return path.join(dir, `daily-${date}.jsonl`);
    }

    /**
     * Append to log file (JSONL format)
     */
    private async appendToLog(filePath: string, data: any): Promise<void> {
        const line = JSON.stringify(data) + "\n";
        await fs.appendFile(filePath, line);
    }
}

// Singleton instance
let rawLoggerInstance: RawLogger | null = null;

export async function getRawLogger(): Promise<RawLogger> {
    if (!rawLoggerInstance) {
        rawLoggerInstance = new RawLogger();
    }
    return rawLoggerInstance;
}
