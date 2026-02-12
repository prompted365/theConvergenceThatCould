import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { MeetgeekApiService } from "../services/meetgeek-api.js";
import { getFusionCore, getDigestGenerator } from "../fusion-core/index.js";
import { getAuditSystem } from "../webhook/audit-system.js";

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

        // Tool: Get pending audits
        this.mcpServer.tool(
            "getPendingAudits",
            {
                limit: z.number().optional().default(10)
            },
            async (args) => {
                try {
                    const auditSystem = await getAuditSystem();
                    const pendingAudits = await auditSystem.getPendingAudits();

                    // Limit results
                    const limitedAudits = pendingAudits.slice(0, args.limit);

                    // Format response
                    const response = {
                        pending_audits: limitedAudits.map(audit => ({
                            signal_id: audit.signal_id,
                            created_at: audit.created_at,
                            wake_reason: audit.claude_wake_reason,
                            automated_urgency: audit.automated_analysis.action_urgency,
                            participants: audit.raw_signal?.participants || []
                        })),
                        total: pendingAudits.length
                    };

                    return {
                        content: [{
                            type: "text",
                            text: JSON.stringify(response, null, 2)
                        }],
                    };
                } catch (error) {
                    return {
                        content: [{
                            type: "text",
                            text: `Error fetching pending audits: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        }],
                    };
                }
            }
        );

        // Tool: Get audit prompt
        this.mcpServer.tool(
            "getAuditPrompt",
            {
                signalId: z.string()
            },
            async (args) => {
                try {
                    const auditSystem = await getAuditSystem();
                    const promptContent = await auditSystem.getAuditPromptContent(args.signalId);

                    return {
                        content: [{
                            type: "text",
                            text: promptContent
                        }],
                    };
                } catch (error) {
                    return {
                        content: [{
                            type: "text",
                            text: `Error fetching audit prompt: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        }],
                    };
                }
            }
        );

        // Tool: Submit audit
        this.mcpServer.tool(
            "submitAudit",
            {
                signalId: z.string(),
                corrections: z.object({
                    content_vectors: z.object({
                        contains_commitment: z.boolean().optional(),
                        contains_threat: z.boolean().optional(),
                        contains_blocker: z.boolean().optional(),
                        contains_resource: z.boolean().optional(),
                        contains_timeline: z.boolean().optional(),
                        contains_new_actor: z.boolean().optional(),
                        contains_contradiction: z.boolean().optional()
                    }).optional(),
                    mission_alignment: z.object({
                        governance_distance: z.number().optional(),
                        enterprise_distance: z.number().optional(),
                        defense_distance: z.number().optional(),
                        business_distance: z.number().optional()
                    }).optional(),
                    actor_assessment: z.record(z.object({
                        reliability: z.number().optional(),
                        authority_domains: z.array(z.string()).optional(),
                        context: z.string().optional()
                    })).optional(),
                    routing: z.object({
                        urgency: z.enum(["immediate", "high", "medium", "low", "archive"]).optional(),
                        action: z.enum(["alert", "verify", "track", "archive"]).optional(),
                        reasoning: z.string().optional()
                    }).optional()
                }),
                audit_scores: z.object({
                    content_vectors_accuracy: z.number().min(0).max(1),
                    mission_alignment_accuracy: z.number().min(0).max(1),
                    actor_assessment_accuracy: z.number().min(0).max(1),
                    pattern_prediction_accuracy: z.number().min(0).max(1),
                    routing_accuracy: z.number().min(0).max(1)
                }),
                strategic_analysis: z.string(),
                learning_feedback: z.array(z.string())
            },
            async (args) => {
                try {
                    const auditSystem = await getAuditSystem();

                    // Calculate overall accuracy
                    const scores = args.audit_scores;
                    const overall_accuracy = (
                        scores.content_vectors_accuracy +
                        scores.mission_alignment_accuracy +
                        scores.actor_assessment_accuracy +
                        scores.pattern_prediction_accuracy +
                        scores.routing_accuracy
                    ) / 5;

                    const accuracyScores = {
                        ...scores,
                        overall_accuracy
                    };

                    const corrections = {
                        content_vectors: args.corrections.content_vectors || {},
                        mission_alignment: args.corrections.mission_alignment || {},
                        actor_assessment: args.corrections.actor_assessment || {},
                        routing: args.corrections.routing || {},
                        strategic_analysis: args.strategic_analysis,
                        learning_feedback: args.learning_feedback
                    };

                    await auditSystem.submitAudit(args.signalId, corrections, accuracyScores);

                    return {
                        content: [{
                            type: "text",
                            text: JSON.stringify({
                                status: "success",
                                signal_id: args.signalId,
                                overall_accuracy,
                                message: `Audit submitted successfully. Overall accuracy: ${(overall_accuracy * 100).toFixed(1)}%`
                            }, null, 2)
                        }],
                    };
                } catch (error) {
                    return {
                        content: [{
                            type: "text",
                            text: `Error submitting audit: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        }],
                    };
                }
            }
        );

        // Tool: Get audit stats
        this.mcpServer.tool(
            "getAuditStats",
            {},
            async () => {
                try {
                    const auditSystem = await getAuditSystem();
                    const stats = await auditSystem.getStats();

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
                            text: `Error fetching audit stats: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        }],
                    };
                }
            }
        );

        // Tool: Get meta-learning report
        this.mcpServer.tool(
            "getMetaLearningReport",
            {
                days: z.number().optional().default(7)
            },
            async (args) => {
                try {
                    const auditSystem = await getAuditSystem();
                    const report = await auditSystem.generateMetaLearningReport(args.days);

                    return {
                        content: [{
                            type: "text",
                            text: JSON.stringify(report, null, 2)
                        }],
                    };
                } catch (error) {
                    return {
                        content: [{
                            type: "text",
                            text: `Error generating meta-learning report: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        }],
                    };
                }
            }
        );

        // Tool: Approve adjustments
        this.mcpServer.tool(
            "approveAdjustments",
            {
                adjustments: z.array(z.object({
                    type: z.string(),
                    approved: z.boolean(),
                    modified_value: z.any().optional()
                }))
            },
            async (args) => {
                try {
                    const auditSystem = await getAuditSystem();
                    const result = await auditSystem.applyAdjustments(args.adjustments as Array<{ type: string; approved: boolean; modified_value?: any }>);

                    return {
                        content: [{
                            type: "text",
                            text: JSON.stringify(result, null, 2)
                        }],
                    };
                } catch (error) {
                    return {
                        content: [{
                            type: "text",
                            text: `Error applying adjustments: ${error instanceof Error ? error.message : 'Unknown error'}`,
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
