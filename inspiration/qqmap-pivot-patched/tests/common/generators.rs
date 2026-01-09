use qqmap::*;
use rand::{Rng, SeedableRng};
use rand::rngs::StdRng;
use rand_distr::{Normal, Uniform};
use chrono::{DateTime, Utc, Duration as ChronoDuration};
use serde::{Serialize, Deserialize};

/// Market regime types for simulation
#[derive(Debug, Clone, Copy)]
pub enum MarketRegime {
    Normal,        // regular volatility
    VolatilitySpike, // increased volatility
    Flash,         // sudden moves
    Trending,      // directional bias
}

/// Narrative sentiment profile for simulation
#[derive(Debug, Clone, Copy)]
pub struct NarrativeProfile {
    pub sentiment_mean: f64,     // -1 to +1
    pub controversy_level: f64,  // 0 to 1
    pub bitterness_level: f64,   // 0 to 1
    pub heat_level: f64,         // 0 to 1
    pub audience_split: f64,     // 0 to 1
    pub cadence_bpm: f64,        // 60 to 180
    pub pitch_variance: f64,     // 0 to 1
}

/// Event in the simulation timeline
#[derive(Debug, Clone)]
pub enum SimulationEvent {
    MarketTick(MarketTick),
    NarrativeContext(LexicalContext),
    RegimeChange(MarketRegime),
}

/// Market data generator with regime switching
pub struct MarketGenerator {
    rng: StdRng,
    symbol: String,
    current_price: f64,
    current_volume: f64,
    current_regime: MarketRegime,
    regime_duration: u32,
    regime_countdown: u32,
    base_volatility: f64,
}

impl MarketGenerator {
    pub fn new(seed: u64, symbol: &str, initial_price: f64) -> Self {
        Self {
            rng: StdRng::seed_from_u64(seed),
            symbol: symbol.to_string(),
            current_price: initial_price,
            current_volume: 10000.0,
            current_regime: MarketRegime::Normal,
            regime_duration: 100,
            regime_countdown: 100,
            base_volatility: 0.02,
        }
    }
    
    pub fn next_tick(&mut self, timestamp: DateTime<Utc>) -> MarketTick {
        // Update regime if needed
        if self.regime_countdown == 0 {
            self.switch_regime();
        }
        self.regime_countdown -= 1;
        
        // Generate price movement based on regime
        let volatility_multiplier = match self.current_regime {
            MarketRegime::Normal => 1.0,
            MarketRegime::VolatilitySpike => 3.0,
            MarketRegime::Flash => 0.1, // very tight then sudden jump
            MarketRegime::Trending => 0.8,
        };
        
        let price_change_pct = if matches!(self.current_regime, MarketRegime::Flash) && self.rng.gen::<f64>() < 0.05 {
            // 5% chance of flash move
            self.rng.gen_range(-0.15..0.15)
        } else {
            let normal = Normal::new(0.0, self.base_volatility * volatility_multiplier).unwrap();
            self.rng.sample(normal)
        };
        
        // Apply trending bias
        let trend_bias = match self.current_regime {
            MarketRegime::Trending => self.rng.gen_range(-0.001..0.001),
            _ => 0.0,
        };
        
        self.current_price *= 1.0 + price_change_pct + trend_bias;
        self.current_price = self.current_price.max(0.01); // floor price
        
        // Generate volume with regime influence
        let volume_multiplier = match self.current_regime {
            MarketRegime::Normal => self.rng.gen_range(0.8..1.2),
            MarketRegime::VolatilitySpike => self.rng.gen_range(2.0..5.0),
            MarketRegime::Flash => self.rng.gen_range(10.0..50.0),
            MarketRegime::Trending => self.rng.gen_range(1.2..2.0),
        };
        
        self.current_volume = (self.current_volume * 0.9 + 10000.0 * volume_multiplier * 0.1).max(100.0);
        
        MarketTick {
            ts: timestamp,
            symbol: self.symbol.clone(),
            price: self.current_price,
            volume: self.current_volume,
        }
    }
    
    fn switch_regime(&mut self) {
        use MarketRegime::*;
        let new_regime = match self.rng.gen_range(0..4) {
            0 => Normal,
            1 => VolatilitySpike,
            2 => Flash,
            _ => Trending,
        };
        
        self.current_regime = new_regime;
        self.regime_duration = self.rng.gen_range(50..300);
        self.regime_countdown = self.regime_duration;
    }
}

/// Narrative context generator
pub struct NarrativeGenerator {
    rng: StdRng,
    profiles: Vec<NarrativeProfile>,
    current_profile_idx: usize,
    profile_countdown: u32,
    context_id_counter: u64,
}

impl NarrativeGenerator {
    pub fn new(seed: u64) -> Self {
        let profiles = vec![
            // Crypto bull run
            NarrativeProfile {
                sentiment_mean: 0.7,
                controversy_level: 0.3,
                bitterness_level: 0.1,
                heat_level: 0.8,
                audience_split: 0.2,
                cadence_bpm: 120.0,
                pitch_variance: 0.6,
            },
            // Crypto bear panic
            NarrativeProfile {
                sentiment_mean: -0.8,
                controversy_level: 0.9,
                bitterness_level: 0.8,
                heat_level: 0.9,
                audience_split: 0.7,
                cadence_bpm: 140.0,
                pitch_variance: 0.9,
            },
            // Earnings mixed
            NarrativeProfile {
                sentiment_mean: 0.1,
                controversy_level: 0.4,
                bitterness_level: 0.2,
                heat_level: 0.3,
                audience_split: 0.5,
                cadence_bpm: 90.0,
                pitch_variance: 0.4,
            },
            // Geopolitical tension
            NarrativeProfile {
                sentiment_mean: -0.3,
                controversy_level: 0.8,
                bitterness_level: 0.6,
                heat_level: 0.7,
                audience_split: 0.8,
                cadence_bpm: 110.0,
                pitch_variance: 0.7,
            },
            // Meme viral
            NarrativeProfile {
                sentiment_mean: 0.9,
                controversy_level: 0.7,
                bitterness_level: 0.3,
                heat_level: 0.9,
                audience_split: 0.6,
                cadence_bpm: 150.0,
                pitch_variance: 0.8,
            },
        ];
        
        Self {
            rng: StdRng::seed_from_u64(seed + 1), // different seed from market
            profiles,
            current_profile_idx: 0,
            profile_countdown: 10,
            context_id_counter: 0,
        }
    }
    
    pub fn next_context(&mut self, timestamp: DateTime<Utc>) -> LexicalContext {
        // Switch profile occasionally
        if self.profile_countdown == 0 {
            self.current_profile_idx = self.rng.gen_range(0..self.profiles.len());
            self.profile_countdown = self.rng.gen_range(5..20);
        }
        self.profile_countdown -= 1;
        
        let profile = self.profiles[self.current_profile_idx].clone();
        
        // Add noise to profile values
        let noise_scale = 0.1;
        let controversy = (profile.controversy_level + self.rng.gen_range(-noise_scale..noise_scale)).clamp(0.0, 1.0);
        let bitterness = (profile.bitterness_level + self.rng.gen_range(-noise_scale..noise_scale)).clamp(0.0, 1.0);
        let heat = (profile.heat_level + self.rng.gen_range(-noise_scale..noise_scale)).clamp(0.0, 1.0);
        let audience_split = (profile.audience_split + self.rng.gen_range(-noise_scale..noise_scale)).clamp(0.0, 1.0);
        let cadence_bpm = (profile.cadence_bpm + self.rng.gen_range(-10.0..10.0)).clamp(60.0, 180.0);
        let pitch_var = (profile.pitch_variance + self.rng.gen_range(-noise_scale..noise_scale)).clamp(0.0, 1.0);
        
        // Generate contextual text based on profile
        let text = self.generate_contextual_text(&profile);
        
        self.context_id_counter += 1;
        
        LexicalContext {
            id: format!("ctx_{}", self.context_id_counter),
            timestamp,
            text,
            cadence_bpm,
            pitch_var,
            controversy_score: controversy,
            bitterness_score: bitterness,
            heat_score: heat,
            audience_split,
        }
    }
    
    fn generate_contextual_text(&mut self, profile: &NarrativeProfile) -> String {
        let texts = if profile.sentiment_mean > 0.5 {
            vec![
                "Bullish momentum building with strong fundamentals",
                "Breaking resistance levels with high volume",
                "Positive news catalysts driving upward movement",
                "Community sentiment extremely bullish",
                "Technical indicators confirming uptrend",
            ]
        } else if profile.sentiment_mean < -0.5 {
            vec![
                "Bearish pressure mounting with weak technicals",
                "Breaking down through key support levels",
                "Negative headlines weighing on sentiment",
                "Fear and uncertainty dominating the market",
                "Technical breakdown confirming downtrend",
            ]
        } else {
            vec![
                "Mixed signals from market participants",
                "Sideways consolidation with low volume",
                "Analysts divided on near-term direction",
                "Waiting for clearer fundamental catalysts",
                "Range-bound trading continues",
            ]
        };
        
        texts[self.rng.gen_range(0..texts.len())].to_string()
    }
}

/// Combined event scheduler for realistic simulation
pub struct EventScheduler {
    market_gen: MarketGenerator,
    narrative_gen: NarrativeGenerator,
    current_time: DateTime<Utc>,
    tick_interval: ChronoDuration,
    narrative_interval: ChronoDuration,
    next_tick_time: DateTime<Utc>,
    next_narrative_time: DateTime<Utc>,
}

impl EventScheduler {
    pub fn new(seed: u64, symbol: &str, initial_price: f64, tick_rate_hz: f64, narrative_rate_hz: f64) -> Self {
        let current_time = Utc::now();
        let tick_interval = ChronoDuration::milliseconds((1000.0 / tick_rate_hz) as i64);
        let narrative_interval = ChronoDuration::milliseconds((1000.0 / narrative_rate_hz) as i64);
        
        Self {
            market_gen: MarketGenerator::new(seed, symbol, initial_price),
            narrative_gen: NarrativeGenerator::new(seed),
            current_time,
            tick_interval,
            narrative_interval,
            next_tick_time: current_time,
            next_narrative_time: current_time,
        }
    }
    
    /// Generate next event in chronological order
    pub fn next_event(&mut self) -> Option<SimulationEvent> {
        if self.next_tick_time <= self.next_narrative_time {
            let event = SimulationEvent::MarketTick(self.market_gen.next_tick(self.next_tick_time));
            self.current_time = self.next_tick_time;
            self.next_tick_time = self.current_time + self.tick_interval;
            Some(event)
        } else {
            let event = SimulationEvent::NarrativeContext(self.narrative_gen.next_context(self.next_narrative_time));
            self.current_time = self.next_narrative_time;
            self.next_narrative_time = self.current_time + self.narrative_interval;
            Some(event)
        }
    }
    
    /// Generate burst of events for stress testing
    pub fn generate_burst(&mut self, tick_count: usize, narrative_count: usize) -> Vec<SimulationEvent> {
        let mut events = Vec::new();
        let burst_interval = ChronoDuration::milliseconds(1);
        
        for _ in 0..tick_count {
            events.push(SimulationEvent::MarketTick(self.market_gen.next_tick(self.current_time)));
            self.current_time = self.current_time + burst_interval;
        }
        
        for _ in 0..narrative_count {
            events.push(SimulationEvent::NarrativeContext(self.narrative_gen.next_context(self.current_time)));
            self.current_time = self.current_time + burst_interval;
        }
        
        events
    }
}