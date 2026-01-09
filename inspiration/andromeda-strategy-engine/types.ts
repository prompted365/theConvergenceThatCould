
export type ViewType = 'Dashboard' | 'Clusters' | 'Frames' | 'Matrix' | 'Publication' | 'Influencers' | 'ee.show' | 'Settings';

export interface PublicationSchedule {
  id: string;
  meta_date: string;
  meta_dow: string;
  meta_platform: string;
  meta_type: string;
  creative_concept_tag: string;
  human_hook: string;
  comment_caption_hashtag: string;
  cta_type: string;
  cognitive_frame_label: string;
  audience_cluster_ids: string[];
  status: 'proposed' | 'approved' | 'scheduled' | 'published' | 'archived' | 'rejected';
  ad_adaptation_ready: 'ready' | 'needs_compliance' | 'needs_cta' | 'needs_hooks' | 'not_suitable';
  conversion_event: 'awareness' | 'consideration' | 'lead' | 'booking_intent' | 'booking_complete';
}

export interface AudienceCluster {
  cluster_id: string;
  name: string;
  description: string;
  key_signals: {
    age_ranges: string[];
    platform_mix: string[];
    typical_path: string[];
  };
  dominant_frames: string[];
  contraindicated_frames: string[];
  status: 'active' | 'candidate';
}

export interface CognitiveFrame {
  id: string;
  name: string;
  description: string;
  effectiveness_score: number;
}

export interface InfluencerOpportunity {
  id: string;
  report_date: string;
  rank: number;
  influencer_name: string;
  tier: 'Mega' | 'Macro' | 'Mid' | 'Micro' | 'Nano';
  opportunity_type: 'Guest Spot' | 'Collaboration' | 'Mention' | 'Ad Read';
  opportunity_score: number;
  urgency_level: 'High' | 'Medium' | 'Low';
  recommended_action: string;
  status: 'pending' | 'accepted' | 'in-progress' | 'completed' | 'rejected';
  cognitive_frame_label: string;
  audience_cluster_ids: string[];
}

export interface EeShowEpisode {
  episode_id: string;
  title: string;
  release_date: string;
  performance: 'HIGH' | 'MEDIUM' | 'LOW';
  key_themes: string[];
  cognitive_frame_label: string;
  audience_cluster_ids: string[];
}

export interface MatrixCellData {
  cluster_id: string;
  frame_id: string;
  coverage_level: 'high' | 'medium' | 'low' | 'none';
  performance_mark: 'strong' | 'average' | 'weak' | 'none';
}
