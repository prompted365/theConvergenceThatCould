/**
 * Debate-Specific VLM Presets
 *
 * Analysis prompts optimized for presidential debate analysis.
 * These extend the base ANALYSIS_PRESETS with debate-specific tasks.
 */

export type DebatePreset =
    | "debate_rhetorical_affect"
    | "debate_audience_reaction"
    | "debate_caption_extract"
    | "debate_scene_context";

export const DEBATE_PRESETS: Record<DebatePreset, string> = {
    debate_rhetorical_affect:
        "Analyze the speaker's rhetorical delivery in this debate segment. " +
        "Report: body language cues (posture, gestures, head movement), " +
        "facial expression during their own statements AND during opponent's statements, " +
        "vocal delivery indicators visible from lip movement and jaw tension, " +
        "eye contact patterns (camera vs opponent vs moderator vs notes). " +
        "Classify the overall rhetorical tone as one of: assertive, defensive, conciliatory, " +
        "aggressive, measured, evasive, passionate, neutral. " +
        "Provide a confidence score 0-1 for your classification. " +
        "IMPORTANT: This is an ESTIMATE based on visual cues only. " +
        "Do not claim to know the speaker's actual feelings or intentions.",

    debate_audience_reaction:
        "Analyze visible audience reactions in this debate segment. " +
        "Report: crowd movement patterns (applause gestures, standing, seated reaction), " +
        "visible facial expressions in audience (if discernible), " +
        "audience density and composition, reaction timing relative to speaker statements. " +
        "Classify overall audience response as: enthusiastic, attentive, divided, " +
        "restless, or not visible. Provide confidence 0-1. " +
        "NOTE: Audience reactions are surface-level observations only.",

    debate_caption_extract:
        "Extract ALL visible text from this debate broadcast frame. " +
        "Focus on: speaker identification chyrons/lower-thirds (name, title, party, state), " +
        "topic labels or segment headers, network branding, " +
        "closed caption text, countdown timers, " +
        "any on-screen graphics with text (polls, quotes, fact-checks). " +
        "For each text element: content, position (top/center/bottom, left/center/right), " +
        "whether it identifies a speaker, and font size (small/medium/large).",

    debate_scene_context:
        "Analyze the overall debate stage layout and context. " +
        "Report: number of podiums/positions visible, speaker positions (left/center/right), " +
        "moderator position, stage design and branding, " +
        "lighting setup (even/dramatic/spotlit), camera angle (wide/medium/close), " +
        "whether split-screen is used, audience visibility, " +
        "any visual indicators of whose turn it is to speak. " +
        "Do NOT attempt to identify speakers by face -- report positions only.",
};
