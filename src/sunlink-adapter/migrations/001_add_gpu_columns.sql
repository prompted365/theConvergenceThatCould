-- Sunlink Database Migration: Add GPU Enhancement Columns
--
-- Run this in Supabase SQL editor or migrate to your database
-- Adds columns to track GPU-enhanced images and costs

-- ========== Assessments Table ==========

ALTER TABLE assessments
ADD COLUMN IF NOT EXISTS rgb_url_4k TEXT,
ADD COLUMN IF NOT EXISTS flux_url_4k TEXT,
ADD COLUMN IF NOT EXISTS dsm_url_4k TEXT,
ADD COLUMN IF NOT EXISTS gpu_cost_usd DECIMAL(10, 6),
ADD COLUMN IF NOT EXISTS gpu_seconds DECIMAL(10, 2),
ADD COLUMN IF NOT EXISTS gpu_provider TEXT,
ADD COLUMN IF NOT EXISTS gpu_job_ids JSONB,
ADD COLUMN IF NOT EXISTS enhanced_at TIMESTAMP WITH TIME ZONE;

-- Add indexes for cost queries
CREATE INDEX IF NOT EXISTS idx_assessments_gpu_cost ON assessments(gpu_cost_usd);
CREATE INDEX IF NOT EXISTS idx_assessments_enhanced_at ON assessments(enhanced_at);

COMMENT ON COLUMN assessments.rgb_url_4k IS 'GPU-enhanced RGB image URL (4x upscale)';
COMMENT ON COLUMN assessments.flux_url_4k IS 'GPU-enhanced flux map URL (4x upscale)';
COMMENT ON COLUMN assessments.dsm_url_4k IS 'GPU-enhanced DSM URL (4x upscale)';
COMMENT ON COLUMN assessments.gpu_cost_usd IS 'GPU processing cost in USD';
COMMENT ON COLUMN assessments.gpu_seconds IS 'GPU time consumed in seconds';
COMMENT ON COLUMN assessments.gpu_provider IS 'GPU provider used (hostedai or cloudflare)';
COMMENT ON COLUMN assessments.gpu_job_ids IS 'Job IDs from GPU provider (array)';
COMMENT ON COLUMN assessments.enhanced_at IS 'Timestamp when images were enhanced';

-- ========== GPU Usage Tracking Table ==========

CREATE TABLE IF NOT EXISTS gpu_usage (
    id SERIAL PRIMARY KEY,
    date DATE NOT NULL,
    period TEXT NOT NULL,
    provider TEXT NOT NULL,
    cost_usd DECIMAL(10, 6) NOT NULL,
    gpu_hours DECIMAL(10, 2) NOT NULL,
    assessments_processed INTEGER NOT NULL DEFAULT 0,
    images_enhanced INTEGER NOT NULL DEFAULT 0,
    jobs_completed INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(date, provider)
);

CREATE INDEX IF NOT EXISTS idx_gpu_usage_date ON gpu_usage(date);
CREATE INDEX IF NOT EXISTS idx_gpu_usage_provider ON gpu_usage(provider);

COMMENT ON TABLE gpu_usage IS 'Daily GPU usage tracking for billing and reporting';

-- ========== GPU Jobs Table (Optional - For Detailed Tracking) ==========

CREATE TABLE IF NOT EXISTS gpu_jobs (
    id TEXT PRIMARY KEY,
    assessment_id TEXT NOT NULL REFERENCES assessments(id),
    image_type TEXT NOT NULL,
    status TEXT NOT NULL,
    provider TEXT NOT NULL,
    cost_usd DECIMAL(10, 6),
    gpu_seconds DECIMAL(10, 2),
    original_url TEXT,
    enhanced_url TEXT,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    error TEXT
);

CREATE INDEX IF NOT EXISTS idx_gpu_jobs_assessment ON gpu_jobs(assessment_id);
CREATE INDEX IF NOT EXISTS idx_gpu_jobs_status ON gpu_jobs(status);
CREATE INDEX IF NOT EXISTS idx_gpu_jobs_submitted ON gpu_jobs(submitted_at);

COMMENT ON TABLE gpu_jobs IS 'Individual GPU job tracking (optional - for debugging)';

-- ========== Functions for Cost Aggregation ==========

CREATE OR REPLACE FUNCTION update_gpu_usage_daily()
RETURNS TRIGGER AS $$
BEGIN
    -- Update daily aggregated stats when assessment is enhanced
    IF NEW.enhanced_at IS NOT NULL AND (OLD.enhanced_at IS NULL OR OLD.enhanced_at != NEW.enhanced_at) THEN
        INSERT INTO gpu_usage (date, period, provider, cost_usd, gpu_hours, assessments_processed, images_enhanced, jobs_completed)
        VALUES (
            DATE(NEW.enhanced_at),
            TO_CHAR(NEW.enhanced_at, 'YYYY-MM'),
            COALESCE(NEW.gpu_provider, 'unknown'),
            NEW.gpu_cost_usd,
            NEW.gpu_seconds / 3600.0,
            1,
            CASE
                WHEN NEW.rgb_url_4k IS NOT NULL THEN 1 ELSE 0
            END +
            CASE
                WHEN NEW.flux_url_4k IS NOT NULL THEN 1 ELSE 0
            END +
            CASE
                WHEN NEW.dsm_url_4k IS NOT NULL THEN 1 ELSE 0
            END,
            1
        )
        ON CONFLICT (date, provider)
        DO UPDATE SET
            cost_usd = gpu_usage.cost_usd + EXCLUDED.cost_usd,
            gpu_hours = gpu_usage.gpu_hours + EXCLUDED.gpu_hours,
            assessments_processed = gpu_usage.assessments_processed + EXCLUDED.assessments_processed,
            images_enhanced = gpu_usage.images_enhanced + EXCLUDED.images_enhanced,
            jobs_completed = gpu_usage.jobs_completed + EXCLUDED.jobs_completed,
            updated_at = NOW();
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update GPU usage stats
DROP TRIGGER IF EXISTS trigger_update_gpu_usage ON assessments;
CREATE TRIGGER trigger_update_gpu_usage
    AFTER INSERT OR UPDATE ON assessments
    FOR EACH ROW
    EXECUTE FUNCTION update_gpu_usage_daily();

-- ========== Views for Reporting ==========

CREATE OR REPLACE VIEW gpu_usage_monthly AS
SELECT
    TO_CHAR(date, 'YYYY-MM') as period,
    provider,
    SUM(cost_usd) as total_cost_usd,
    SUM(gpu_hours) as total_gpu_hours,
    SUM(assessments_processed) as total_assessments,
    SUM(images_enhanced) as total_images,
    SUM(jobs_completed) as total_jobs,
    MIN(date) as period_start,
    MAX(date) as period_end
FROM gpu_usage
GROUP BY TO_CHAR(date, 'YYYY-MM'), provider
ORDER BY period DESC, provider;

COMMENT ON VIEW gpu_usage_monthly IS 'Monthly GPU usage aggregated by provider';

-- ========== Sample Queries ==========

-- Total GPU cost this month
-- SELECT SUM(cost_usd) as monthly_cost FROM gpu_usage WHERE date >= DATE_TRUNC('month', CURRENT_DATE);

-- Assessments with GPU enhancement
-- SELECT id, address, gpu_cost_usd, enhanced_at FROM assessments WHERE enhanced_at IS NOT NULL ORDER BY enhanced_at DESC LIMIT 10;

-- Average GPU cost per assessment
-- SELECT AVG(gpu_cost_usd) as avg_cost FROM assessments WHERE gpu_cost_usd IS NOT NULL;

-- Monthly cost trend
-- SELECT period, total_cost_usd, total_assessments FROM gpu_usage_monthly ORDER BY period DESC;
