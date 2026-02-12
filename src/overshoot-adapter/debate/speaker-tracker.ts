/**
 * Speaker Tracker
 *
 * Identifies speakers from debate video captions, lower-thirds, and
 * closed caption annotations. Uses text patterns only -- NO face recognition.
 *
 * Text extraction comes from Overshoot VLM's text_extraction preset.
 */

import type { DebateSpeaker } from "./types.js";

/** Callback fired on speaker change */
export type SpeakerChangeCallback = (
    prevSpeaker: DebateSpeaker | null,
    nextSpeaker: DebateSpeaker,
) => void;

export class SpeakerTracker {
    private speakers: Map<string, DebateSpeaker> = new Map();
    private activeSpeakerId: string | null = null;
    private onSpeakerChangeCallbacks: SpeakerChangeCallback[] = [];

    /** Get the currently active speaker */
    getActiveSpeaker(): DebateSpeaker | null {
        if (!this.activeSpeakerId) return null;
        return this.speakers.get(this.activeSpeakerId) || null;
    }

    /** Get all registered speakers */
    getAllSpeakers(): DebateSpeaker[] {
        return Array.from(this.speakers.values());
    }

    /** Get a speaker by ID */
    getSpeaker(id: string): DebateSpeaker | null {
        return this.speakers.get(id) || null;
    }

    /**
     * Pre-register a speaker (manual assignment before debate starts).
     * Returns the DebateSpeaker with a generated ID.
     */
    assignSpeaker(name: string, label?: string): DebateSpeaker {
        const id = this.nameToId(name);
        const existing = this.speakers.get(id);
        if (existing) return existing;

        const speaker: DebateSpeaker = {
            id,
            name,
            label: label || name,
            identifiedBy: "manual",
        };
        this.speakers.set(id, speaker);
        return speaker;
    }

    /**
     * Process extracted text from VLM to identify the current speaker.
     * Tries multiple caption patterns common in debate broadcasts.
     */
    processText(text: string): DebateSpeaker | null {
        const detected = this.extractSpeakerFromText(text);
        if (!detected) return null;

        const id = this.nameToId(detected.name);
        let speaker = this.speakers.get(id);

        if (!speaker) {
            speaker = {
                id,
                name: detected.name,
                label: detected.label || detected.name,
                identifiedBy: detected.method,
            };
            this.speakers.set(id, speaker);
        }

        // Fire speaker change if different
        if (this.activeSpeakerId !== id) {
            const prev = this.getActiveSpeaker();
            this.activeSpeakerId = id;
            for (const cb of this.onSpeakerChangeCallbacks) {
                cb(prev, speaker);
            }
        }

        return speaker;
    }

    /** Register a callback for speaker changes */
    onSpeakerChange(callback: SpeakerChangeCallback): () => void {
        this.onSpeakerChangeCallbacks.push(callback);
        return () => {
            const idx = this.onSpeakerChangeCallbacks.indexOf(callback);
            if (idx >= 0) this.onSpeakerChangeCallbacks.splice(idx, 1);
        };
    }

    /** Reset all tracking state */
    reset(): void {
        this.speakers.clear();
        this.activeSpeakerId = null;
    }

    // ============= PRIVATE =============

    private extractSpeakerFromText(
        text: string,
    ): { name: string; label?: string; method: "caption" | "ocr" } | null {
        // Normalize whitespace
        const normalized = text.replace(/\s+/g, " ").trim();

        // Pattern 1: "SPEAKER NAME:" prefix (common in transcripts)
        // e.g. "FORMER PRESIDENT TRUMP:" or "VICE PRESIDENT HARRIS:"
        const colonPattern = /^([A-Z][A-Z\s.'-]+):\s/m;
        const colonMatch = normalized.match(colonPattern);
        if (colonMatch) {
            const raw = colonMatch[1].trim();
            return {
                name: this.normalizeName(raw),
                label: raw,
                method: "caption",
            };
        }

        // Pattern 2: Closed caption speaker annotation
        // e.g. "[Biden]" or ">> Harris:" or "[MODERATOR]"
        const bracketPattern = /\[([A-Za-z\s.'-]+)\]/;
        const bracketMatch = normalized.match(bracketPattern);
        if (bracketMatch) {
            return {
                name: this.normalizeName(bracketMatch[1]),
                method: "caption",
            };
        }

        const chevronPattern = /^>>\s*([A-Za-z\s.'-]+):/m;
        const chevronMatch = normalized.match(chevronPattern);
        if (chevronMatch) {
            return {
                name: this.normalizeName(chevronMatch[1]),
                method: "caption",
            };
        }

        // Pattern 3: Lower-third graphic text (OCR from name chyrons)
        // e.g. "Sen. John Smith (R-TX)" or "Gov. Jane Doe (D-CA)"
        const lowerThirdPattern =
            /(?:Sen\.|Rep\.|Gov\.|Fmr\.\s*(?:Pres\.|VP)|Vice\s*President|President|Secretary)\s+([A-Za-z\s.'-]+?)(?:\s*\([RDI]-[A-Z]{2}\))?$/m;
        const lowerThirdMatch = normalized.match(lowerThirdPattern);
        if (lowerThirdMatch) {
            const name = this.normalizeName(lowerThirdMatch[1]);
            return { name, label: lowerThirdMatch[0].trim(), method: "ocr" };
        }

        // Pattern 4: Simple "LASTNAME" all-caps chyron
        const allCapsName = /^([A-Z]{3,}(?:\s[A-Z]{3,})*)$/m;
        const allCapsMatch = normalized.match(allCapsName);
        if (allCapsMatch) {
            return {
                name: this.normalizeName(allCapsMatch[1]),
                method: "ocr",
            };
        }

        return null;
    }

    private normalizeName(raw: string): string {
        return raw
            .trim()
            .split(/\s+/)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(" ");
    }

    private nameToId(name: string): string {
        return name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
    }
}
