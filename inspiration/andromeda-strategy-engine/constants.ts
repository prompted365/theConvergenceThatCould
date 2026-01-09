
import type { ViewType, PublicationSchedule, AudienceCluster, CognitiveFrame, InfluencerOpportunity, EeShowEpisode, MatrixCellData } from './types';

export const NAV_ITEMS: { name: ViewType }[] = [
  { name: 'Dashboard' },
  { name: 'Clusters' },
  { name: 'Frames' },
  { name: 'Matrix' },
  { name: 'Publication' },
  { name: 'Influencers' },
  { name: 'ee.show' },
  { name: 'Settings' },
];

export const MOCK_CLUSTERS: AudienceCluster[] = [
  { cluster_id: 'wellness_seekers_35-60', name: 'Wellness Seekers (35-60)', description: 'Individuals actively seeking alternative health solutions and holistic wellness.', key_signals: { age_ranges: ['35-45', '46-60'], platform_mix: ['Facebook', 'Instagram'], typical_path: ['Ad Click -> Blog -> Lead Form'] }, dominant_frames: ['validation_relief', 'authority_validation'], contraindicated_frames: ['skeptic_reframe'], status: 'active' },
  { cluster_id: 'biohacker_innovators_25-45', name: 'Biohacker Innovators (25-45)', description: 'Tech-savvy individuals interested in cutting-edge health technology and optimization.', key_signals: { age_ranges: ['25-35', '36-45'], platform_mix: ['YouTube', 'Podcast'], typical_path: ['Podcast -> Website -> Booking'] }, dominant_frames: ['curiosity_discovery', 'self_efficacy'], contraindicated_frames: [], status: 'active' },
  { cluster_id: 'skeptic_converts_40-65', name: 'Skeptic Converts (40-65)', description: 'Users who were initially skeptical but were convinced by data and testimonials.', key_signals: { age_ranges: ['40-55', '56-65'], platform_mix: ['Facebook', 'Website'], typical_path: ['Testimonial Ad -> Webinar -> Consultation'] }, dominant_frames: ['skeptic_reframe', 'social_proof'], contraindicated_frames: ['belonging_community'], status: 'active' },
  { cluster_id: 'family_health_advocates_30-50', name: 'Family Health Advocates (30-50)', description: 'Parents and caregivers looking for safe, effective health solutions for their families.', key_signals: { age_ranges: ['30-40', '41-50'], platform_mix: ['Instagram', 'Blog'], typical_path: ['IG Story -> Link in Bio -> E-book Download'] }, dominant_frames: ['belonging_community', 'validation_relief'], contraindicated_frames: [], status: 'candidate' },
];

export const MOCK_FRAMES: CognitiveFrame[] = [
  { id: 'validation_relief', name: 'Validation & Relief', description: 'Affirms a user\'s existing health concerns and offers a path to relief.', effectiveness_score: 0.85 },
  { id: 'curiosity_discovery', name: 'Curiosity & Discovery', description: 'Presents novel information or technology that sparks interest.', effectiveness_score: 0.92 },
  { id: 'authority_validation', name: 'Authority & Validation', description: 'Uses expert opinions, credentials, and scientific backing to build trust.', effectiveness_score: 0.88 },
  { id: 'belonging_community', name: 'Belonging & Community', description: 'Fosters a sense of community around shared experiences and goals.', effectiveness_score: 0.75 },
  { id: 'self_efficacy', name: 'Self-Efficacy', description: 'Empowers the user to take control of their health journey.', effectiveness_score: 0.81 },
  { id: 'skeptic_reframe', name: 'Skeptic Reframe', description: 'Addresses and reframes common doubts with logic and evidence.', effectiveness_score: 0.79 },
];

export const MOCK_SCHEDULE: PublicationSchedule[] = [
    { id: 'prop-001', meta_date: '2024-08-15', meta_dow: 'Thursday', meta_platform: 'Instagram', meta_type: 'IG Reel ①/3', creative_concept_tag: 'benefits', human_hook: 'Tired of feeling drained? This could be why.', comment_caption_hashtag: 'Energy levels explained #wellness #biohacking', cta_type: 'engagement', cognitive_frame_label: 'validation_relief', audience_cluster_ids: ['wellness_seekers_35-60'], status: 'proposed', ad_adaptation_ready: 'ready', conversion_event: 'awareness' },
    { id: 'prop-002', meta_date: '2024-08-16', meta_dow: 'Friday', meta_platform: 'Facebook', meta_type: 'Carousel - Infographic', creative_concept_tag: 'statistics', human_hook: 'The science behind cellular energy.', comment_caption_hashtag: 'Unlock your potential with science. #EESystem #Energy', cta_type: 'education', cognitive_frame_label: 'authority_validation', audience_cluster_ids: ['biohacker_innovators_25-45', 'skeptic_converts_40-65'], status: 'proposed', ad_adaptation_ready: 'needs_cta', conversion_event: 'consideration' },
    { id: 'appr-001', meta_date: '2024-08-12', meta_dow: 'Monday', meta_platform: 'Podcast', meta_type: 'Podcast Episode', creative_concept_tag: 'skeptic_conversion', human_hook: 'From Doubter to Believer: A Doctor\'s Journey', comment_caption_hashtag: 'Listen to the full episode on all platforms! #podcast #health', cta_type: 'soft_conversion', cognitive_frame_label: 'skeptic_reframe', audience_cluster_ids: ['skeptic_converts_40-65'], status: 'approved', ad_adaptation_ready: 'not_suitable', conversion_event: 'lead' },
    { id: 'pub-001', meta_date: '2024-08-01', meta_dow: 'Thursday', meta_platform: 'YouTube', meta_type: 'Video Testimonial', creative_concept_tag: 'social_proof', human_hook: 'Her life changed in 2 hours. Here\'s how.', comment_caption_hashtag: 'Real stories, real results. #testimonial #healing', cta_type: 'hard_conversion', cognitive_frame_label: 'belonging_community', audience_cluster_ids: ['family_health_advocates_30-50'], status: 'published', ad_adaptation_ready: 'ready', conversion_event: 'booking_intent' },
];

export const MOCK_INFLUENCERS: InfluencerOpportunity[] = [
    { id: 'inf-001', report_date: '2024-08-10', rank: 1, influencer_name: 'WellnessWarrior Jane', tier: 'Macro', opportunity_type: 'Guest Spot', opportunity_score: 95, urgency_level: 'High', recommended_action: 'Feature on ee.show to discuss bio-resonance.', status: 'pending', cognitive_frame_label: 'authority_validation', audience_cluster_ids: ['wellness_seekers_35-60'] },
    { id: 'inf-002', report_date: '2024-08-10', rank: 2, influencer_name: 'BioHack Bros', tier: 'Mid', opportunity_type: 'Collaboration', opportunity_score: 88, urgency_level: 'Medium', recommended_action: 'Co-create a YouTube video explaining cellular voltage.', status: 'pending', cognitive_frame_label: 'curiosity_discovery', audience_cluster_ids: ['biohacker_innovators_25-45'] },
    { id: 'inf-003', report_date: '2024-08-10', rank: 3, influencer_name: 'HealthyHome Mom', tier: 'Micro', opportunity_type: 'Mention', opportunity_score: 82, urgency_level: 'Low', recommended_action: 'Send product for organic review on IG Stories.', status: 'in-progress', cognitive_frame_label: 'social_proof', audience_cluster_ids: ['family_health_advocates_30-50'] },
    { id: 'inf-004', report_date: '2024-08-09', rank: 4, influencer_name: 'ScienceExplained', tier: 'Macro', opportunity_type: 'Ad Read', opportunity_score: 79, urgency_level: 'Medium', recommended_action: 'Sponsor podcast episode on energy medicine.', status: 'completed', cognitive_frame_label: 'skeptic_reframe', audience_cluster_ids: ['skeptic_converts_40-65'] },
];

export const MOCK_EESHOW: EeShowEpisode[] = [
    { episode_id: 'ep-12', title: 'The Future of Energy is Here', release_date: '2024-08-05', performance: 'HIGH', key_themes: ['Scalar Waves', 'Cellular Health'], cognitive_frame_label: 'curiosity_discovery', audience_cluster_ids: ['biohacker_innovators_25-45'] },
    { episode_id: 'ep-11', title: 'A Skeptical Scientist Investigates', release_date: '2024-07-29', performance: 'HIGH', key_themes: ['Clinical Data', 'Peer Review'], cognitive_frame_label: 'skeptic_reframe', audience_cluster_ids: ['skeptic_converts_40-65'] },
    { episode_id: 'ep-10', title: 'Community Healing Stories', release_date: '2024-07-22', performance: 'MEDIUM', key_themes: ['Testimonials', 'Group Energy'], cognitive_frame_label: 'belonging_community', audience_cluster_ids: ['family_health_advocates_30-50', 'wellness_seekers_35-60'] },
];

export const MOCK_MATRIX_DATA: MatrixCellData[] = [
    { cluster_id: 'wellness_seekers_35-60', frame_id: 'validation_relief', coverage_level: 'high', performance_mark: 'strong' },
    { cluster_id: 'wellness_seekers_35-60', frame_id: 'authority_validation', coverage_level: 'medium', performance_mark: 'strong' },
    { cluster_id: 'wellness_seekers_35-60', frame_id: 'belonging_community', coverage_level: 'low', performance_mark: 'average' },
    { cluster_id: 'wellness_seekers_35-60', frame_id: 'skeptic_reframe', coverage_level: 'none', performance_mark: 'none' },
    { cluster_id: 'biohacker_innovators_25-45', frame_id: 'curiosity_discovery', coverage_level: 'high', performance_mark: 'strong' },
    { cluster_id: 'biohacker_innovators_25-45', frame_id: 'self_efficacy', coverage_level: 'medium', performance_mark: 'average' },
    { cluster_id: 'biohacker_innovators_25-45', frame_id: 'authority_validation', coverage_level: 'low', performance_mark: 'weak' },
    { cluster_id: 'skeptic_converts_40-65', frame_id: 'skeptic_reframe', coverage_level: 'medium', performance_mark: 'strong' },
    { cluster_id: 'skeptic_converts_40-65', frame_id: 'authority_validation', coverage_level: 'high', performance_mark: 'average' },
    { cluster_id: 'family_health_advocates_30-50', frame_id: 'belonging_community', coverage_level: 'low', performance_mark: 'strong' },
];
