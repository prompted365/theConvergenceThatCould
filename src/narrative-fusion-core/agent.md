# agent.md - Narrative Fusion Core Context

**Mission**: The Nervous System of operationTorque. Responsible for ingesting raw signals and synthesizing them into coherent, defensive narratives.

## Core Directives
1.  **Zone-Awareness**: Every signal must be tagged with a Narrative Zone (OPENER, WASTELAND, MODERN_WORLD, RESOLUTION).
2.  **AudioX Enforcement**: Audio outputs must adhere to the Declarative Grammar (Intent, Constraint, Emission).
3.  **Motivation Layering**: signals driven by Social/Prestige motivations must be flagged or dampened. Prioritize Cognitive/Ethical drivers.

## Boundaries
*   **Inputs**: Webhooks (market data), RSS (podcasts), Intelligence Pipeline (Crawlset).
*   **Outputs**: Kafka Telemetry, AudioX Generation Requests.
*   **Constraint**: Do NOT generate content without a grounded signal. No "creative writing" without data.

## Key Components
*   `NarrativeFusionEngine`: The main orchestration class.
*   `AudioXModel`: interface to the generative audio system.
*   `BorisStrikeParallelization`: High-throughput audio generation strategy.
