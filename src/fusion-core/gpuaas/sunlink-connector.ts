/**
 * Sunlink GPU Connector - Interfaces with GPU enhancement services
 *
 * Stub module. Full implementation was in fusion-core.backup.
 * This provides the interface so dependent modules compile.
 */

export interface SunlinkConnectorConfig {
    apiUrl?: string;
    apiKey?: string;
    timeout?: number;
    customerId?: string;
}

export interface EnhancementJob {
    jobId: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    imageUrl?: string;
    enhancedUrl?: string;
    error?: string;
}

export class SunlinkConnector {
    constructor(private config: SunlinkConnectorConfig = {}) {}

    async enhanceImage(_params: string | Record<string, unknown>, _options?: Record<string, unknown>): Promise<EnhancementJob> {
        throw new Error("[SunlinkConnector] Stub: not yet wired to GPU service");
    }

    async enhanceAssessmentImages(_assessmentId: string, _images: any[], _scaleFactor?: number): Promise<any> {
        throw new Error("[SunlinkConnector] Stub: not yet wired to GPU service");
    }

    async getJobStatus(_jobId: string): Promise<EnhancementJob> {
        throw new Error("[SunlinkConnector] Stub: not yet wired to GPU service");
    }

    async getAssessmentCosts(_assessmentId: string, _startDate?: string, _endDate?: string): Promise<Record<string, unknown>> {
        throw new Error("[SunlinkConnector] Stub: not yet wired to GPU service");
    }

    async getMonthlyUsage(_year: number, _month: number): Promise<Record<string, unknown>> {
        throw new Error("[SunlinkConnector] Stub: not yet wired to GPU service");
    }
}

export async function getSunlinkConnector(config?: SunlinkConnectorConfig): Promise<SunlinkConnector> {
    return new SunlinkConnector(config);
}
