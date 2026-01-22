# Mito Audio Production: Prompts & Scripts Compendium

> A comprehensive archive of the declarative media grammar used in the EESystem Mito video production pipeline.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Global Prompt Systems](#global-prompt-systems)
3. [Layer 1: Environmental SFX](#layer-1-environmental-sfx)
4. [Layer 2: Narrative-Driven Spatial Audio](#layer-2-narrative-driven-spatial-audio)
5. [Voiceover Script & Direction](#voiceover-script--direction)
6. [Zone Classification System](#zone-classification-system)
7. [Pipeline Scripts Reference](#pipeline-scripts-reference)
8. [Appendix: Full Prompt Database](#appendix-full-prompt-database)

---

## Architecture Overview

This production uses a **layer-aware context compiler** approach that separates:

| Component | Purpose | Implementation |
|-----------|---------|----------------|
| **Intent** | Why this moment exists | Narrative beat, zone classification |
| **Constraint** | What boundaries exist | Embedded negative prompts, volume layers |
| **Emission** | What signal should exist | Sound design, spatial positioning |

### The Five-Section Prompt Structure

```
SOUND_DESIGN:    [positive sound elements]
VOLUME_LAYERS:   [background/midground/foreground with levels]
SPATIAL:         [positioning and movement]
NARRATIVE:       [emotional/story beats with color translation]
EXCLUDE:         [embedded negative prompt - what NOT to generate]
```

---

## Global Prompt Systems

### AudioX Layer 1 - Global Positive
```
realistic sound effects, foley audio, environmental ambience,
cinematic sound design, high fidelity audio, natural acoustics,
spatial audio depth
```

### AudioX Global Negative
```
music, musical instruments, soundtrack, melody, harmony, singing,
vocals, voice, speech, dialogue, words, narration, talking,
orchestral, electronic music, guitar, piano, drums, synthesizer,
beat, rhythm, chord, composition, song, humming, whistling, lyrics
```

### Layer 2 Embedded Negative (Natural Language)
```
EXCLUDE: no music, no melody, no harmony, no singing, no vocals,
no instruments, no orchestral sounds, no electronic music, no guitar,
no piano, no drums, no synthesizer, no beat, no rhythm, no song,
no soundtrack, no musical score, purely sound effects and ambience only
```

---

## Layer 1: Environmental SFX

### Setting-Based Prompt System

Each clip inherits from a **setting category** that provides environmental context:

#### Exterior / Nature
**Clips:** 1, 15, 16, 41
```
outdoor ambience, birds chirping, gentle breeze through leaves,
natural environmental sounds, warm sunny atmosphere, peaceful outdoor setting
```

#### Cellular Interior
**Clips:** 2, 39
```
deep underwater-like ambience, soft bubbling, particle movement sounds,
ethereal resonance, gentle whooshing, subaquatic atmosphere,
muffled organic sounds
```

#### Wasteland
**Clips:** 3, 4
```
desolate wind howling, sand and dust blowing, distant ominous rumbles,
dry cracked earth, oppressive atmosphere, sparse environmental sounds
```

#### Battle / Chase
**Clips:** 5, 6, 7, 8, 9, 10, 11, 12, 13
```
LOUD intense action sounds, thunderous explosions, massive impacts,
earth-shaking rumbles, roaring fire, heavy debris crashes,
powerful energy blasts, overwhelming chaos, booming bass impacts,
dramatic cinematic action
```

#### EESystem Interior
**Clips:** 14, 27, 28, 29, 30, 37, 38, 40
```
soft electronic hum, gentle screen ambience, cozy indoor atmosphere,
subtle energy field presence, calm interior space, quiet technological sounds
```

#### Flying / Aerial
**Clips:** 17, 20, 21, 34, 35
```
wind rushing past, high altitude atmosphere, aerial perspective sounds,
cape or fabric flapping, open sky ambience, electrical grid humming below
```

#### Modern Life Stress
**Clips:** 18, 19, 24
```
urban city noise, traffic sounds, phone notification buzzes, crowd murmur,
office environment hum, technological interference, anxious atmosphere
```

#### Teaching
**Clips:** 22, 23, 25, 26
```
quiet classroom atmosphere, chalk on board sounds, soft ambient room tone,
gentle pointer taps, calm educational setting
```

#### Forest Vision
**Clips:** 31, 32, 33, 36
```
enchanted forest ambience, birds singing, leaves rustling gently,
magical particle shimmer, soft breeze through trees, peaceful nature sounds,
mystical atmosphere
```

---

## Layer 2: Narrative-Driven Spatial Audio

### The Five-Section Architecture (Detailed Examples)

#### Clip 1 - Intimate Presence (OPENER)

**Scene:** Mito direct to camera - opening statement

| Section | Content |
|---------|---------|
| **SOUND_DESIGN** | intimate room presence, soft breath awareness, quiet contemplative atmosphere, personal internal space, organic warmth |
| **VOLUME_LAYERS** | BACKGROUND at very quiet: barely audible soft room ambience; MIDGROUND at moderate: gentle breath presence in center; FOREGROUND at full: clear close voice space |
| **SPATIAL** | centered intimate positioning, close mic feel, enveloping soft presence |
| **NARRATIVE** | warm amber lighting translated to warm organic harmonics, safe personal space, quiet contemplation |
| **EXCLUDE** | no music, no melody, no harmony, no singing, no instruments, no orchestral, no electronic music, purely ambient sound effects |

**Combined Prompt:**
```
SOUND DESIGN: intimate room presence, soft breath awareness, quiet
contemplative atmosphere, personal internal space, organic warmth.
VOLUME LAYERS: background at very quiet barely audible soft room ambience,
midground at moderate gentle breath presence in center, foreground at full
clear close voice space. SPATIAL: centered intimate positioning, close mic
feel, enveloping soft presence. NARRATIVE: warm amber lighting translated
to warm organic harmonics, safe personal space, quiet contemplation.
EXCLUDE: no music, no melody, no harmony, no singing, no instruments,
no orchestral, no electronic music, purely ambient sound effects only.
```

---

#### Clip 3 - Tension Build (WASTELAND)

**Scene:** Flashback begins - chaos approaching

| Section | Content |
|---------|---------|
| **SOUND_DESIGN** | dramatic whoosh transition, post-apocalyptic rumble, radiation crackle building, creaking metal debris, unstable structures groaning, ash particles, desolate wind |
| **VOLUME_LAYERS** | FOREGROUND at full dominant: dramatic whoosh into flashback at 0-1.5s; BACKGROUND at low vast: distant radiation hum and oppressive pressure; MIDGROUND at moderate threatening: creaking debris and structural sounds |
| **SPATIAL** | transition from intimate to vast wide wasteland, center expanding outward, threats from all directions |
| **NARRATIVE** | dark reds and ash grays suggesting deep ominous low frequencies with aggressive mid presence, tension building atmosphere |
| **EXCLUDE** | no music, no melody, no harmony, no singing, no instruments, purely environmental destruction sounds |

---

#### Clip 4 - Night Terror (WASTELAND)

**Scene:** Night terror - they see the glow

| Section | Content |
|---------|---------|
| **SOUND_DESIGN** | oppressive night silence, predatory emptiness, distant hunter scraping movements, circling presence, Mito's vulnerable golden glow pulse, exposed biophotonic hum, heartbeat-like rhythm |
| **VOLUME_LAYERS** | BACKGROUND at very low vast: oppressive night silence; MIDGROUND at moderate from periphery: distant predator movements; FOREGROUND at prominent center: vulnerable glow pulse like exposed heartbeat |
| **SPATIAL** | vast threatening space, threats from periphery all sides, vulnerability exposed at center, predators closing from left at 2.5s and right at 4s |
| **NARRATIVE** | deep black suggesting ominous sub-bass weight, golden glow suggesting warm hopeful harmonics amidst danger, held breath tension |
| **EXCLUDE** | no music, no melody, no harmony, purely creature sounds and environmental tension |

---

#### Clip 6 - Massive Eruption (WASTELAND)

**Scene:** Running - massive eruption behind

| Section | Content |
|---------|---------|
| **SOUND_DESIGN** | desperate running footsteps continuous, labored breathing gasping, wind rushing past, MASSIVE EXPLOSION eruption behind at 2.0s, debris flying past, shockwave pressure |
| **VOLUME_LAYERS** | MIDGROUND at prominent moving forward: continuous running; BACKGROUND at moderate surround: wind rushing; FOREGROUND at DOMINANT from rear: MASSIVE EXPLOSION at 2.0s with debris sweep left-to-right 2.5-3.5s |
| **SPATIAL** | running forward movement, explosion from far rear center at 2.0s BOOMING, debris sweeping left to right, shockwave pressure from rear to front at 2.2s |
| **NARRATIVE** | explosion bright orange-red translated to searing aggressive frequencies and massive sub-bass impact, running darkness translated to urgent low-mid body |
| **EXCLUDE** | no music, no melody, no harmony, purely explosive destruction sounds running foley and environmental chaos |

---

## Voiceover Script & Direction

### Character Profile

> **Hiccup-esque (How to Train Your Dragon)** - young, earnest, slightly awkward but brave.
> NOT depressing. Always an undercurrent of hope even in dark moments.

### Voice Configuration

```json
{
  "voice_id": "qx8DBkEGDnCiqnIEMqei",
  "voice_name": "Mito Voice",
  "model_id": "eleven_multilingual_v2",
  "base_settings": {
    "stability": 0.4,
    "similarity_boost": 0.75,
    "style": 0.5,
    "speed": 1.0
  }
}
```

### Emotional Zone Voice Settings

| Zone | Clips | Tone | Stability | Style | Speed |
|------|-------|------|-----------|-------|-------|
| **OPENER** | 1-2 | Matter of fact, wistful gratitude | 0.5 | 0.35 | 0.95 |
| **WASTELAND** | 3-13 | Survival tension to wonder | 0.3 | 0.65 | 1.0 |
| **MODERN_WORLD** | 14-22 | Animated educator | 0.35 | 0.7 | 1.05 |
| **EESYSTEM** | 23-41 | Warm excitement, protective pride | 0.4 | 0.55 | 0.95 |

### Complete Script with Direction

#### ACT I: OPENER (Clips 1-2)

**CUE 1.1** | Clip 1 | ONSCREEN | 0:00-0:05
```
"By all accounts... I should be dead."
```
*Direction: Matter of fact. Not sad - genuinely amazed. Like 'can you believe it?' Pause before 'dead' is reflective, not dramatic.*

**CUE 1.2** | Clip 2 | ONSCREEN | 0:05-0:10
```
"But here I am. It's been a few months now. Long enough to look back."
```
*Direction: Warm gratitude. Small smile in voice. 'Here I am' has wonder.*

---

#### ACT II: WASTELAND (Clips 3-13)

**CUE 2.1** | Clip 3 | VO | 0:10-0:15
```
"Back then, I didn't know what was happening."
```
*Direction: Hushed, remembering. Slight fear creeping in. This is the start of the scary part.*

**CUE 2.2** | Clips 3-4 | VO_SPLIT | 0:13-0:18
```
"I just knew I was running out of charge."
```
*Direction: Dread building. 'Running out' feels desperate. Voice getting tighter.*

**CUE 2.3** | Clip 4 | VO | 0:18-0:23
```
"Night was the worst. That's when they could see the glow."
```
*Direction: Real fear now. 'The glow' - this is terrifying to Mito. Hunted feeling.*

**CUE 2.4** | Clip 5 | VO | 0:23-0:25
```
"I didn't wait. I just ran."
```
*Direction: Quick, breathless. Survival instinct.*

**CUE 2.5** | Clip 6 | VO | 0:25-0:30
```
"And then everything behind me erupted."
```
*Direction: Whispered awe at the memory. Brief pause before 'erupted'.*

**CUE 2.6** | Clip 7 | VO | 0:30-0:35
```
"They were faster than me. Stronger. Hungrier."
```
*Direction: Each word lands heavy. Dread. But NOT defeated - Mito survived this.*

**CUE 2.7** | Clip 8 | VO | 0:35-0:40
```
"I should have been finished right there."
```
*Direction: Matter of fact acceptance. But with a hint of 'and yet...'*

**CUE 2.8** | Clip 9 | VO | 0:40-0:45
```
"But something intervened. A guardian."
```
*Direction: SHIFT - wonder enters voice. Hope! 'Guardian' is said with awe.*

**CUE 2.9** | Clip 10 | VO | 0:45-0:50
```
"Energy I'd never seen before."
```
*Direction: Pure amazement. Like seeing magic for the first time.*

**CUE 2.10** | Clip 11 | VO | 0:50-0:55
```
"He didn't just fight them. He restructured the chaos."
```
*Direction: Admiration. 'Restructured' - this is key word. Say it like it's beautiful.*

**CUE 2.11** | Clip 12 | VO | 0:55-1:00
```
"Coherence against corruption. The radiation couldn't touch him."
```
*Direction: Reverent. 'Coherence' is almost holy.*

**CUE 2.12** | Clip 13 | VO | 1:00-1:05
```
"He pulled me out. Light. Then stillness."
```
*Direction: Peaceful transition. The rescue. Gratitude.*

---

#### ACT III: MODERN WORLD (Clips 14-22)

**CUE 2.13** | Clip 14 | VO | 1:05-1:10
```
"That was months ago."
```
*Direction: Bridge moment. Reflective.*

**CUE 1.3** | Clip 15 | ONSCREEN | 1:10-1:15
```
"My savior teleported me here. This is where I'm taking you today."
```
*Direction: ENERGY SHIFT - now we're animated! Excited to show you something.*

**CUE 1.4** | Clip 16 | ONSCREEN | 1:15-1:20
```
"But first - let me show you what almost killed me."
```
*Direction: Playful setup. Like Hiccup saying 'let me tell you about the dragons.'*

**CUE 1.5** | Clip 17 | ONSCREEN | 1:20-1:22
```
"See what I mean?"
```
*Direction: Quick, pointing down. Animated gesture in voice.*

**CUE 2.14** | Clip 17 | VO | 1:22-1:25
```
"The grid. It's everywhere."
```
*Direction: Ominous but educational.*

**CUE 2.15** | Clip 18 | VO | 1:25-1:30
```
"Modern life is an assault. Notifications. Stress. The invisible web pressing down."
```
*Direction: Animated frustration! Exasperated at what humans put up with.*

**CUE 2.16** | Clip 19 | VO | 1:30-1:35
```
"Phones everywhere. Doom scrollers. This is what suppresses us."
```
*Direction: Almost comically exasperated. 'Doom scrollers' - said with disbelief.*

**CUE 2.17** | Clip 20 | VO | 1:35-1:40
```
"We can't charge. Can't repair. Some places are just oppressive."
```
*Direction: Real concern but not despair. Educational urgency.*

**CUE 1.6** | Clip 21 | ONSCREEN | 1:40-1:45
```
"That's what you're feeling. Fatigue. Brain fog. Something's off."
```
*Direction: Knowing, sympathetic. 'I see you.' Validating their experience.*

**CUE 2.18** | Clip 22 | VO | 1:45-1:50
```
"But there are places where coherence wins. This is one of them."
```
*Direction: HOPE RETURNS - voice lifts. Excitement building.*

---

#### ACT IV: EESYSTEM (Clips 23-41)

**CUE 1.7** | Clip 23 | ONSCREEN | 1:50-1:55
```
"This is me - inside every cell of your body."
```
*Direction: EXCITED now! Showing off. Pride. Like 'this is my home!'*

**CUE 1.8** | Clip 24 | ONSCREEN | 1:55-2:00
```
"Scalar energy doesn't force. It invites. It passes through, around, with."
```
*Direction: Warm teaching. 'Invites' is key - say it gently.*

**CUE 1.9** | Clip 25 | ONSCREEN | 2:00-2:05
```
"See how steady? No spikes. That's coherence. That's my jam."
```
*Direction: Playful pride! 'That's my jam' - Hiccup humor.*

**CUE 1.10** | Clip 26 | ONSCREEN | 2:05-2:10
```
"The EES puts energy back in. And that's Lucy - pinned between headphones and doom scroll. Sheesh."
```
*Direction: Affectionate exasperation. 'Sheesh' - playful eye roll.*

**CUE 2.19** | Clip 27 | VO | 2:10-2:15
```
"Lucy is my human. Today she finally walked through those doors."
```
*Direction: Protective pride. 'My human' - ownership and love.*

**CUE 2.20** | Clip 28 | VO | 2:15-2:20
```
"The screens were running. Geometry forming. She didn't know what she was walking into."
```
*Direction: Quiet excitement. Knowing smile. Secret about to unfold.*

**CUE 2.21** | Clip 29 | VO | 2:20-2:25
```
"Biophotonic light drifted between the screens. Sacred geometry everywhere."
```
*Direction: Wonder. Poetic. Like describing a cathedral.*

**CUE 2.22** | Clip 30 | VO | 2:25-2:30
```
"She felt it. Something in her began to synchronize."
```
*Direction: Tender. 'Synchronize' - almost whispered. Hope.*

**CUE 2.23** | Clip 31 | VO | 2:30-2:35
```
"Her world swung into the harmonies of nature."
```
*Direction: Flowing, dream-like. Beautiful imagery.*

**CUE 2.24** | Clip 32 | VO | 2:35-2:40
```
"She reached for her headphones. The old programming said stay distracted."
```
*Direction: Tension moment. Internal conflict. But hopeful undertone.*

**CUE 2.25** | Clip 33 | VO | 2:40-2:45
```
"But something stronger said: be present. She pulled them down."
```
*Direction: TRIUMPH! Breakthrough moment. 'Be present' is the key.*

**CUE 2.26** | Clip 34 | VO | 2:45-2:50
```
"What she saw next, her mind wouldn't remember. But her cells would."
```
*Direction: Mysterious, knowing. 'Her cells would' - Mito's domain.*

**CUE 2.27** | Clip 35 | VO | 2:50-2:55
```
"The wood wide web. Everything connected. Coherence at scale."
```
*Direction: Awe. Like standing in a forest and feeling it all.*

**CUE 2.28** | Clip 36 | VO | 2:55-3:00
```
"In the center of it all, she rested. Peaceful. Held. The forest faded but the peace remained."
```
*Direction: Lullaby quality. Tender. Protective.*

**CUE 2.29** | Clip 37 | VO | 3:00-3:05
```
"Thirty screens. Thirty flows. All cascading. Lucy on the couch - receiving."
```
*Direction: Observational pride. Like a parent watching their kid succeed.*

**CUE 2.30** | Clip 38 | VO | 3:05-3:10
```
"And down here? That's me. Finally charged. Finally purring."
```
*Direction: JOYFUL! Mito's happiness. The 'purring' is delighted.*

**CUE 2.31** | Clip 39 | VO | 3:10-3:15
```
"Energy out. Regeneration in. This is what I was made for."
```
*Direction: Purpose. Pride. 'Made for' - existential satisfaction.*

**CUE 2.32** | Clip 40 | VO | 3:15-3:20
```
"She woke up smiling. Laughing even. I don't think she knew why. But I did."
```
*Direction: Warm knowing. Secret joy. 'But I did' - proud, affectionate.*

**CUE 1.11** | Clip 41 | ONSCREEN | 3:20-3:25
```
"So that's the story. By all accounts, I should be dead. But here I am - charged, coherent, ready. And if Lucy found her way back, so can you."
```
*Direction: FINALE - callback to opening. Matter of fact becomes triumphant. 'So can you' - direct, hopeful, inviting.*

---

## Zone Classification System

### Zone-to-Clip Mapping

```
OPENER      [1, 2]                           → Intimate presence
WASTELAND   [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] → Tension/survival arc
MODERN      [14, 15, 16, 17, 18, 19, 20, 21, 22]  → Educational transition
EESYSTEM    [23-41]                          → Resolution/transformation
```

### Zone Crossfade Rules

| Transition Type | Crossfade Duration |
|-----------------|-------------------|
| Same Zone | 250ms |
| Zone Change | 100ms |

---

## Pipeline Scripts Reference

### Core Production Scripts

| Script | Purpose |
|--------|---------|
| `batch_process.py` | AudioX Layer 1 SFX generation from video |
| `run_layer2_v2.py` | Layer 2 narrative-driven SFX generation |
| `generate_mito_vo_v2.py` | ElevenLabs TTS with zone-aware settings |
| `marry_vo_to_clips_v2.py` | Video + VO + SFX marriage pipeline |
| `production_master.py` | Full production orchestration |
| `multilingual_production.py` | Language-parametric production |

### Analysis Scripts

| Script | Purpose |
|--------|---------|
| `analyze_layer2_test.py` | Layer 2 quality comparison |
| `analyze_enhanced_test.py` | Enhanced prompt A/B testing |
| `analyze_all_tests.py` | Aggregate test analysis |

### Testing Scripts

| Script | Purpose |
|--------|---------|
| `test_layer2_comparison.py` | Layer 2 prompt comparison |
| `run_layer2_test.py` | Layer 2 generation testing |
| `run_layer2_enhanced.py` | Enhanced narrative prompts |
| `test_dubbing_api.py` | ElevenLabs Dubbing API testing |

---

## Appendix: Full Prompt Database

### All 41 Clip Prompts (Layer 1)

| Clip | Setting | Clip-Specific Prompt |
|------|---------|---------------------|
| 1 | exterior_nature | small bird chirping on sign, light breeze rustling plant leaves, distant ambient outdoor sounds, footsteps on pavement |
| 2 | cellular | gentle floating movement, soft particle drift sounds, quiet cellular ambience, subtle organic resonance |
| 3 | wasteland | heavy footsteps on dry dirt, backpack straps creaking, exhausted movement, wind gusts, distant ominous presence |
| 4 | wasteland | campfire crackling and popping, metal mug clink, exhausted breathing, approaching footsteps in distance, tension building |
| 5 | battle_chase | MASSIVE explosion erupting, deafening blast wave, intense fire roar, silhouette dramatic impact |
| 6 | battle_chase | MASSIVE explosion blasting, deafening boom, heavy debris chunks slamming into ground, intense fire roaring, frantic pounding footsteps |
| 7 | battle_chase | frantic pounding footsteps, monster screeches piercing, roaring flames behind, panicked sprinting, heavy breathing |
| 8 | battle_chase | thundering heartbeat, heavy panicked gasping, monster growls close and threatening, sweat tension |
| 9 | battle_chase | ground CRACKING loudly, dust clouds whooshing, desperate pounding footsteps, monsters charging behind |
| 10 | battle_chase | heroic WHOOSH arrival, powerful electronic hum, energy surge building, dramatic entrance impact |
| 11 | battle_chase | tense standoff energy, fire ROARING between combatants, monster snarls, crackling power buildup |
| 12 | battle_chase | POWERFUL energy beam blast, massive impact explosion, monster screech of pain, debris flying everywhere |
| 13 | battle_chase | ground RUMBLING with immense power, energy waves PULSING outward, triumphant power surge, symbol activation boom |
| 14 | eesystem_interior | cozy chair settling sounds, soft screen color shifts, peaceful indoor ambience, gentle nighttime atmosphere |
| 15 | exterior_nature | birds chirping nearby, warm breeze, outdoor ambient sounds, welcoming atmosphere, gentle nature sounds |
| 16 | exterior_nature | consistent outdoor ambience, bird songs, light wind, peaceful entrance atmosphere |
| 17 | flying_aerial | wind rushing past at speed, cape flapping dramatically, high altitude air sounds, soaring movement |
| 18 | modern_life_stress | phone buzzing repeatedly, notification dings, anxious energy, digital overwhelm sounds, stressed breathing |
| 19 | modern_life_stress | heavy traffic noise, car horns honking, engine idling, urban crowd sounds, phone tapping |
| 20 | flying_aerial | high altitude wind, electrical grid humming below, static crackling, city ambience from above, energy field interference |
| 21 | flying_aerial | wind at altitude, electrical interference sounds, grid pulsing below, aerial perspective ambience |
| 22 | teaching | chalk drawing on board, soft classroom ambience, gentle pointer movements, quiet educational atmosphere |
| 23 | teaching | chalk sounds, cosmic ambient undertone, diagram reveal sounds, educational presentation atmosphere |
| 24 | modern_life_stress | layered urban sounds, traffic from left panel, phone buzzing center, office keyboard and sighs right, modern exhaustion |
| 25 | teaching | energy wave whoosh, golden shimmer sounds, gentle power demonstration, logo reveal ambience |
| 26 | teaching | pointer tap on board, globe spinning sound, pin placement clicks, educational atmosphere |
| 27 | eesystem_interior | door opening softly, footsteps entering room, screen ambience beginning, quiet wonder atmosphere |
| 28 | eesystem_interior | settling into couch, headphones adjusting, screen patterns shifting, immersive room atmosphere |
| 29 | eesystem_interior | energy field activating, golden shimmer building, transformation beginning, power surrounding body |
| 30 | eesystem_interior | DNA helix energy spiral, bird wing flutter, cellular transformation sounds, ethereal transition beginning |
| 31 | forest_vision | forest birds singing, leaves rustling overhead, magical atmosphere, gentle breeze, nature awakening |
| 32 | forest_vision | headphone removal sound, birds singing louder, forest coming alive, choice moment, nature calling |
| 33 | forest_vision | full nature symphony, birds in chorus, magical sparkle sounds, wonder and presence, forest embrace |
| 34 | flying_aerial | high altitude perspective, wind at elevation, sacred geometry energy hum, vast network pulsing, aerial nature sounds |
| 35 | flying_aerial | orbital movement wind, energy network resonance, interconnected nature sounds, peaceful altitude |
| 36 | forest_vision | peaceful breathing, butterfly wing flutters, soft forest floor sounds, magical ambient shimmer, deep rest |
| 37 | eesystem_interior | deep peaceful rest, sacred geometry energy hum, screen patterns flowing, protective field ambience |
| 38 | eesystem_interior | soft breathing, gentle screen hum, peaceful sleep atmosphere, quiet healing space |
| 39 | cellular | healthy cellular resonance, golden energy pulsing, vibrant particle movement, renewed life sounds, triumphant glow |
| 40 | eesystem_interior | continued peaceful rest, soft room ambience, gentle breathing, healing in progress |
| 41 | exterior_nature | ice clinking in glass, relaxed outdoor ambience, warm breeze, distant nature sounds, contentment atmosphere |

---

## Generation Parameters

### AudioX Layer 1 Settings
```json
{
  "cfg_scale": 9.0,
  "steps": 100,
  "seed": -1,
  "sampler": "dpmpp-3m-sde",
  "duration": "from_video"
}
```

### AudioX Layer 2 Settings
```json
{
  "duration": 10,
  "steps": 150,
  "cfg_scale": 8.5,
  "format": "wav",
  "sample_rate": 44100
}
```

### ElevenLabs TTS Settings
```json
{
  "model_id": "eleven_multilingual_v2",
  "output_format": "mp3_44100_128"
}
```

---

*Generated: 2026-01-15*
*Pipeline Version: 2.1.0*
*Total Runtime: 3:25 (205 seconds)*
