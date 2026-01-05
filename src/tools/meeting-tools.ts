import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { MeetgeekApiService } from "../services/meetgeek-api.js";
import { getFusionCore, getDigestGenerator } from "../fusion-core/index.js";

export class MeetingTools {
    constructor(
        private mcpServer: McpServer,
        private apiService: MeetgeekApiService
    ) {}

    registerTools() {
        this.registerMeetingsTools();
        this.registerMeetingDetailsTools();
        this.registerTranscriptTools();
        this.registerHighlightsTools();
        this.registerSummaryTools();
        this.registerTeamMeetingsTools();
        this.registerFusionCoreTools();
        // TODO: Future implementation
        // this.registerUploadRecordingTools();
    }

    private registerMeetingsTools() {
        this.mcpServer.tool(
            "meetings",
            {
                cursor: z.string().optional(),
                limit: z.number().optional(),
            },
            async (args) => {
                try {
                    const data = await this.apiService.getMeetings(args);
                    return {
                        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
                    };
                } catch (error) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: `Error fetching meetings: ${error instanceof Error ? error.message : 'Unknown error'}`,
                            },
                        ],
                    };
                }
            }
        );
    }

    private registerMeetingDetailsTools() {
        this.mcpServer.tool(
            "meetingDetails",
            {
                meetingId: z.string(),
            },
            async (args) => {
                try {
                    const data = await this.apiService.getMeetingDetails(args.meetingId);
                    return {
                        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
                    };
                } catch (error) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: `Error fetching meeting details: ${error instanceof Error ? error.message : 'Unknown error'}`,
                            },
                        ],
                    };
                }
            }
        );
    }

    private registerTranscriptTools() {
        this.mcpServer.tool(
            "transcript",
            {
                meetingId: z.string(),
                cursor: z.string().optional(),
                limit: z.number().optional(),
                processSignal: z.boolean().optional().describe("Process through fusion core signal analysis"),
            },
            async (args) => {
                try {
                    const { meetingId, processSignal, ...params } = args;
                    const data = await this.apiService.getTranscript(meetingId, params);

                    // Process through fusion core if requested
                    if (processSignal) {
                        const fusionCore = await getFusionCore();
                        const participants = this.extractParticipants(data);

                        const result = await fusionCore.processSignal(
                            "meetgeek",
                            meetingId,
                            participants,
                            data,
                            { type: "transcript" }
                        );

                        return {
                            content: [{
                                type: "text",
                                text: JSON.stringify({
                                    original_data: data,
                                    fusion_analysis: {
                                        signal_id: result.signal_id,
                                        action_required: result.action_required,
                                        evaluation: result.evaluation
                                    }
                                }, null, 2)
                            }],
                        };
                    }

                    return {
                        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
                    };
                } catch (error) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: `Error fetching transcript: ${error instanceof Error ? error.message : 'Unknown error'}`,
                            },
                        ],
                    };
                }
            }
        );
    }

    private registerHighlightsTools() {
        this.mcpServer.tool(
            "highlights",
            {
                meetingId: z.string(),
            },
            async (args) => {
                try {
                    const data = await this.apiService.getHighlights(args.meetingId);
                    return {
                        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
                    };
                } catch (error) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: `Error fetching highlights: ${error instanceof Error ? error.message : 'Unknown error'}`,
                            },
                        ],
                    };
                }
            }
        );
    }

    private registerSummaryTools() {
        this.mcpServer.tool(
            "summary",
            {
                meetingId: z.string(),
            },
            async (args) => {
                try {
                    const data = await this.apiService.getSummary(args.meetingId);
                    return {
                        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
                    };
                } catch (error) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: `Error fetching summary: ${error instanceof Error ? error.message : 'Unknown error'}`,
                            },
                        ],
                    };
                }
            }
        );
    }

    private registerTeamMeetingsTools() {
        this.mcpServer.tool(
            "teamMeetings",
            {
                teamId: z.string(),
                cursor: z.string().optional(),
                limit: z.number().optional(),
            },
            async (args) => {
                try {
                    const { teamId, ...params } = args;
                    const data = await this.apiService.getTeamMeetings(teamId, params);
                    return {
                        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
                    };
                } catch (error) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: `Error fetching team meetings: ${error instanceof Error ? error.message : 'Unknown error'}`,
                            },
                        ],
                    };
                }
            }
        );
    }

    /**
     * Register Fusion Core tools for signal processing
     */
    private registerFusionCoreTools() {
        // Tool: Get Fusion Core statistics
        this.mcpServer.tool(
            "fusionStats",
            {},
            async () => {
                try {
                    const fusionCore = await getFusionCore();
                    const stats = await fusionCore.getStats();

                    return {
                        content: [{
                            type: "text",
                            text: JSON.stringify(stats, null, 2)
                        }],
                    };
                } catch (error) {
                    return {
                        content: [{
                            type: "text",
                            text: `Error fetching fusion core stats: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        }],
                    };
                }
            }
        );

        // Tool: Process queue (batch process recent meetings)
        this.mcpServer.tool(
            "processQueue",
            {
                limit: z.number().optional().default(10).describe("Number of recent meetings to process"),
            },
            async (args) => {
                try {
                    const meetings = await this.apiService.getMeetings({ limit: args.limit });
                    const fusionCore = await getFusionCore();

                    const signals = meetings.data?.items?.map((meeting: any) => ({
                        source: "meetgeek" as const,
                        sourceId: meeting.id,
                        participants: meeting.participants || [],
                        rawData: meeting,
                        metadata: { type: "meeting" },
                    })) || [];

                    const result = await fusionCore.batchProcess(signals);

                    return {
                        content: [{
                            type: "text",
                            text: JSON.stringify({
                                queue_processed: true,
                                ...result,
                            }, null, 2)
                        }],
                    };
                } catch (error) {
                    return {
                        content: [{
                            type: "text",
                            text: `Error processing queue: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        }],
                    };
                }
            }
        );

        // Tool: Generate daily digest
        this.mcpServer.tool(
            "generateDailyDigest",
            {},
            async () => {
                try {
                    const generator = await getDigestGenerator();
                    const digestPath = await generator.generateDailyDigest();

                    return {
                        content: [{
                            type: "text",
                            text: `Daily digest generated: ${digestPath}`
                        }],
                    };
                } catch (error) {
                    return {
                        content: [{
                            type: "text",
                            text: `Error generating digest: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        }],
                    };
                }
            }
        );

        // Tool: Generate weekly digest
        this.mcpServer.tool(
            "generateWeeklyDigest",
            {},
            async () => {
                try {
                    const generator = await getDigestGenerator();
                    const digestPath = await generator.generateWeeklyDigest();

                    return {
                        content: [{
                            type: "text",
                            text: `Weekly digest generated: ${digestPath}`
                        }],
                    };
                } catch (error) {
                    return {
                        content: [{
                            type: "text",
                            text: `Error generating digest: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        }],
                    };
                }
            }
        );
    }

    // TODO: Future implementation
    // private registerUploadRecordingTools() {
    //     this.mcpServer.tool(
    //         "uploadRecording",
    //         {
    //             download_url: z.string(),
    //             language_code: z.string(),
    //             template_name: z.string().optional(),
    //         },
    //         async (args) => {
    //             try {
    //                 const data = await this.apiService.uploadRecording(args);
    //                 return {
    //                     content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    //                 };
    //             } catch (error) {
    //                 return {
    //                     content: [
    //                         {
    //                             type: "text",
    //                             text: `Error uploading recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
    //                         },
    //                     ],
    //                 };
    //             }
    //         }
    //     );
    // }

    /**
     * Extract participant names from meeting data
     */
    private extractParticipants(data: any): string[] {
        // Try different common field names
        const participants: string[] = [];

        if (data.participants) {
            participants.push(...data.participants);
        }

        if (data.attendees) {
            participants.push(...data.attendees);
        }

        if (data.speakers) {
            participants.push(...data.speakers);
        }

        // Extract from transcript if available
        if (data.transcript && Array.isArray(data.transcript)) {
            const speakers = new Set<string>();
            data.transcript.forEach((entry: any) => {
                if (entry.speaker) speakers.add(entry.speaker);
            });
            participants.push(...Array.from(speakers));
        }

        return [...new Set(participants)]; // Remove duplicates
    }
}
