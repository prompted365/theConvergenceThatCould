# AudioX Multilingual Localization Pipeline

**Source:** AudioX Multilingual Production Script
**Priority:** P2 (MEDIUM)
**Size:** ~8KB

---

## Overview

Complete localization workflow for multilingual media production. Demonstrates translation → text-to-speech → audio mixing → video marriage pipeline with language-specific voice selection and cultural adaptation.

---

## Pipeline Architecture

```
English Source (41 clips with VO + SFX)
    ↓
[Translation] Google Translate API → Spanish text
    ↓
[VO Generation] ElevenLabs TTS → Spanish voice-over
    ↓
[Audio Mixing] Reuse SFX layers + new VO → Spanish audio
    ↓
[Zone Stitching] Same crossfade logic → Full Spanish audio
    ↓
[Video Marriage] FFmpeg binding → Spanish video
    ↓
Spanish Localized Production (41 clips)
```

---

## Script: `multilingual_production.py`

### Core Components

**Translation Module:**
```python
class TranslationService:
    def __init__(self, api='google'):
        self.api = api  # 'google', 'deepl', 'azure'

    def translate_script(self, source_text, source_lang, target_lang):
        """Translate voice-over script preserving timing marks"""
        # Split by timing markers
        segments = self.parse_timed_segments(source_text)

        # Translate each segment
        translated = []
        for segment in segments:
            translated_text = self.call_api(
                segment.text,
                source_lang,
                target_lang
            )
            translated.append({
                'text': translated_text,
                'timing': segment.timing,
                'clip_id': segment.clip_id
            })

        return translated
```

**Voice Selection:**
```python
VOICE_MAPPING = {
    'en': {
        'default': 'Rachel',      # ElevenLabs voice ID
        'male': 'Adam',
        'female': 'Rachel'
    },
    'es_es': {  # Spanish (Spain)
        'default': 'Diego',
        'male': 'Diego',
        'female': 'Monica'
    },
    'es_mx': {  # Spanish (Mexico)
        'default': 'Carlos',
        'male': 'Carlos',
        'female': 'Sofia'
    },
    'fr': {  # French
        'default': 'Antoine',
        'male': 'Antoine',
        'female': 'Camille'
    },
    'de': {  # German
        'default': 'Hans',
        'male': 'Hans',
        'female': 'Greta'
    }
}
```

**TTS Configuration:**
```python
class TTSService:
    def __init__(self, provider='elevenlabs'):
        self.provider = provider

    def generate_voiceover(self, text, voice_id, target_lang):
        """Generate localized voice-over with language-specific settings"""

        # Language-specific prosody adjustments
        settings = self.get_language_settings(target_lang)

        return self.call_tts_api(
            text=text,
            voice_id=voice_id,
            stability=settings['stability'],
            similarity_boost=settings['similarity_boost'],
            style=settings['style'],
            language=target_lang
        )

    def get_language_settings(self, lang):
        """Language-specific TTS parameters"""
        return {
            'en': {'stability': 0.75, 'similarity_boost': 0.85, 'style': 0.5},
            'es_es': {'stability': 0.70, 'similarity_boost': 0.80, 'style': 0.6},
            'es_mx': {'stability': 0.70, 'similarity_boost': 0.80, 'style': 0.7},
            'fr': {'stability': 0.72, 'similarity_boost': 0.82, 'style': 0.55},
            'de': {'stability': 0.78, 'similarity_boost': 0.88, 'style': 0.45}
        }.get(lang, {'stability': 0.75, 'similarity_boost': 0.85, 'style': 0.5})
```

---

## Workflow Steps

### Step 1: Extract Source Script
```python
# Load English VO cue sheet
with open('configs/vo_cues/mito_vo_cues_v2.json') as f:
    english_cues = json.load(f)

# Extract text by clip
script_by_clip = {}
for cue in english_cues:
    clip_id = cue['clip_id']
    if clip_id not in script_by_clip:
        script_by_clip[clip_id] = []
    script_by_clip[clip_id].append({
        'text': cue['text'],
        'timing': cue['timing']
    })
```

### Step 2: Translate Text
```python
translator = TranslationService(api='google')

spanish_cues = []
for clip_id, segments in script_by_clip.items():
    for segment in segments:
        translated_text = translator.translate(
            text=segment['text'],
            source='en',
            target='es_es'
        )

        spanish_cues.append({
            'clip_id': clip_id,
            'text': translated_text,
            'timing': segment['timing'],
            'cue_id': f"cue_{clip_id:03d}_es"
        })

# Save Spanish cue sheet
with open('configs/vo_cues/mito_vo_cues_es_es.json', 'w') as f:
    json.dump(spanish_cues, f, indent=2, ensure_ascii=False)
```

### Step 3: Generate Localized Voice-Over
```python
tts = TTSService(provider='elevenlabs')

for cue in spanish_cues:
    audio = tts.generate_voiceover(
        text=cue['text'],
        voice_id=VOICE_MAPPING['es_es']['default'],  # 'Diego'
        target_lang='es_es'
    )

    # Adjust duration to match original timing
    audio = adjust_duration(
        audio,
        target_duration=cue['timing']['duration_ms'] / 1000.0
    )

    # Save
    output_path = f"outputs/vo_es_es/{cue['cue_id']}.wav"
    save_audio(audio, output_path)
```

### Step 4: Reuse SFX Layers
**Key Insight:** Environmental SFX (Layer 1) and narrative SFX (Layer 2) are language-agnostic. Only VO needs translation.

```python
# SFX layers from English production
sfx_layer1_files = glob('outputs/production/sfx_layer1/*.wav')
sfx_layer2_files = glob('outputs/production/sfx_layer2/*.wav')

# Copy to Spanish production directory
for sfx_file in sfx_layer1_files + sfx_layer2_files:
    shutil.copy(sfx_file, 'outputs/production_es_es/')
```

### Step 5: Mix Spanish VO + SFX
```python
from production_master import AudioMixer

mixer = AudioMixer()

for clip_id in range(1, 42):
    # Load components
    sfx_layer1 = load_audio(f'outputs/production/sfx_layer1/clip_{clip_id:03d}.wav')
    sfx_layer2 = load_audio(f'outputs/production/sfx_layer2/clip_{clip_id:03d}.wav')
    vo_spanish = load_audio(f'outputs/vo_es_es/cue_{clip_id:03d}_es.wav')

    # Mix with same levels as English version
    mixed = mixer.mix_layers(
        layer1=sfx_layer1,
        layer2=sfx_layer2,
        voiceover=vo_spanish,
        levels={
            'sfx_layer1': 0,
            'sfx_layer2': -6,
            'voiceover': 0,
            'married_output': -3
        }
    )

    save_audio(mixed, f'outputs/production_es_es/mixed/clip_{clip_id:03d}.wav')
```

### Step 6: Zone-Aware Stitching
```python
# Reuse zone definitions (same for all languages)
zones = load_zones('configs/zone_definitions.json')

# Stitch with same crossfade logic
stitcher = ZoneAwareStitcher(zones)

full_audio_spanish = stitcher.stitch(
    clips=range(1, 42),
    audio_dir='outputs/production_es_es/mixed/',
    crossfade_zone_change=100,  # ms
    crossfade_same_zone=250     # ms
)

save_audio(full_audio_spanish, 'outputs/mito_full_mixed_es_es.wav')
```

### Step 7: Video Marriage
```python
import subprocess

for clip_id in range(1, 42):
    video_path = f'assets/videos/clip_{clip_id:03d}.mp4'
    audio_path = f'outputs/production_es_es/mixed/clip_{clip_id:03d}.wav'
    output_path = f'outputs/production_es_es/final/clip_{clip_id:03d}_es_es.mp4'

    subprocess.run([
        'ffmpeg', '-y',
        '-i', video_path,
        '-i', audio_path,
        '-c:v', 'copy',
        '-c:a', 'aac', '-b:a', '192k',
        '-shortest',
        output_path
    ])
```

---

## Translation Quality Considerations

### 1. Timing Preservation
**Challenge:** Translated text may be longer/shorter than original.

**Solution:**
```python
def adjust_translation_timing(original_duration, translated_text, original_text):
    """Scale TTS generation speed to match original duration"""

    # Calculate length ratio
    ratio = len(translated_text) / len(original_text)

    # Adjust TTS speed
    if ratio > 1.2:  # Translation significantly longer
        speed_adjustment = 1.15  # Speed up by 15%
    elif ratio < 0.8:  # Translation significantly shorter
        speed_adjustment = 0.85  # Slow down by 15%
    else:
        speed_adjustment = 1.0  # Normal speed

    return {
        'duration': original_duration,
        'speed': speed_adjustment,
        'stretch': ratio > 1.2  # May need time-stretching
    }
```

### 2. Cultural Adaptation
Some concepts don't translate literally:

```python
CULTURAL_ADAPTATIONS = {
    ('en', 'es_es'): {
        'mitochondria': 'mitocondrias',
        'scalar energy': 'energía escalar',
        'cell battery': 'batería celular'  # Metaphor works in Spanish
    },
    ('en', 'de'): {
        'cell battery': 'Zellenergie'  # German prefers direct term
    }
}

def adapt_translation(text, source_lang, target_lang):
    adaptations = CULTURAL_ADAPTATIONS.get((source_lang, target_lang), {})
    for original, adapted in adaptations.items():
        text = text.replace(original, adapted)
    return text
```

### 3. Emphasis Preservation
Maintain emotional emphasis across languages:

```python
# In original English cue
{
  "text": "Your cells are not broken. They're exhausted.",
  "delivery": {
    "emphasis": ["exhausted"]
  }
}

# In Spanish translation
{
  "text": "Tus células no están rotas. Están agotadas.",
  "delivery": {
    "emphasis": ["agotadas"]  # Equivalent word in Spanish
  }
}
```

---

## Supported Languages

### Primary Implementation
- **English (en)** - Source language
- **Spanish - Spain (es_es)** - First localization

### Planned Expansions
- **Spanish - Mexico (es_mx)** - Latin American Spanish variant
- **French (fr)** - European French
- **German (de)** - Standard German
- **Portuguese - Brazil (pt_br)** - Brazilian Portuguese

---

## Cost Analysis

### Per Language (41 clips)

**Translation API (Google Translate):**
- Characters: ~8,500 (total VO script)
- Cost: $0.17 (at $20/million characters)

**TTS API (ElevenLabs):**
- Characters: ~8,500
- Cost: $8.50 (at $1/1,000 characters for premium voices)

**Total per language:** ~$8.67

**For 5 languages:** ~$43.35 (plus English source)

---

## Integration with operationTorque

### Multi-Venture Localization

```typescript
// In operationTorque deployment system
const ventures = ['integraite', 'sunlink', 'mitochondria'];
const languages = ['en', 'es_es', 'fr', 'de'];

for (const venture of ventures) {
  for (const lang of languages) {
    const localizationJob = {
      venture,
      source_lang: 'en',
      target_lang: lang,
      assets: getVentureAssets(venture),
      pipeline: 'translate_tts_mix_stitch_marry'
    };

    await localizationOrchestrator.execute(localizationJob);
  }
}
```

### Boris Strike Parallelization

```rust
// In Boris Strike orchestration
let localization_strikes = languages
    .into_iter()
    .map(|lang| {
        Strike::new("localize_production")
            .with_input(SourceProduction)
            .with_param("target_lang", lang)
            .with_mode(Mode::Constructor)
    })
    .collect();

// All languages in parallel (5 languages simultaneously)
let localized_outputs = executor.execute_parallel(localization_strikes).await;
```

### Covenant for Localization

```typescript
const localizationCovenant = {
  realityState: {
    sourceLanguage: 'en',
    sourceAssets: ['41 clips', 'VO script', 'SFX layers'],
    targetLanguage: 'es_es'
  },

  targetState: {
    localizedProduction: '41 clips with Spanish VO',
    culturallyAdapted: true,
    timingPreserved: true,
    qualityEquivalent: true
  },

  strategy: {
    steps: [
      'translate_script',
      'generate_localized_vo',
      'reuse_sfx_layers',
      'mix_layers',
      'stitch_with_zones',
      'marry_to_video'
    ],
    constraints: {
      translation_api: 'google',
      tts_api: 'elevenlabs',
      voice: 'Diego',
      preserve_timing: true,
      reuse_sfx: true  // Efficiency optimization
    }
  }
};
```

---

## Quality Validation

### Automated Checks
```python
def validate_localization(original, localized, target_lang):
    checks = []

    # 1. Duration match
    duration_diff = abs(original.duration - localized.duration)
    checks.append({
        'test': 'duration_match',
        'passed': duration_diff < 0.5,  # ±0.5 seconds
        'value': duration_diff
    })

    # 2. Audio levels
    checks.append({
        'test': 'audio_levels',
        'passed': -60 <= localized.peak_db <= 0,
        'value': localized.peak_db
    })

    # 3. Clip count
    checks.append({
        'test': 'clip_count',
        'passed': len(original.clips) == len(localized.clips),
        'value': len(localized.clips)
    })

    # 4. Language detection
    detected_lang = detect_language(localized.transcript)
    checks.append({
        'test': 'language_correct',
        'passed': detected_lang == target_lang,
        'value': detected_lang
    })

    return all(c['passed'] for c in checks), checks
```

### Human Review Checklist
- [ ] Translation accuracy (native speaker review)
- [ ] Cultural appropriateness
- [ ] Emphasis and emotion preserved
- [ ] Timing synchronization with video
- [ ] Audio quality equivalent to source
- [ ] No technical artifacts

---

## Optimization Strategies

### 1. Incremental Updates
Only re-localize changed clips:
```python
def incremental_localization(source_manifest, target_manifest):
    """Compare manifests and only process changed clips"""
    changed_clips = []

    for clip_id in range(1, 42):
        source_hash = source_manifest[clip_id]['hash']
        target_hash = target_manifest.get(clip_id, {}).get('hash')

        if source_hash != target_hash:
            changed_clips.append(clip_id)

    return changed_clips
```

### 2. SFX Layer Reuse
Since SFX is language-agnostic, reuse across all localizations:
```python
# Generate SFX once
sfx_layers = generate_sfx_layers(clips, lang='universal')

# Reuse for all languages
for lang in languages:
    vo_localized = generate_vo(clips, lang)
    mixed = mix_layers(sfx_layers, vo_localized)
```

### 3. Caching Translations
Cache translations for reuse:
```python
translation_cache = {}

def cached_translate(text, source_lang, target_lang):
    cache_key = f"{text}:{source_lang}:{target_lang}"

    if cache_key in translation_cache:
        return translation_cache[cache_key]

    translated = translation_api.translate(text, source_lang, target_lang)
    translation_cache[cache_key] = translated

    return translated
```

---

## Next Steps

1. **Test multilingual pipeline** - Run on sample clips
2. **Integrate with Boris** - Parallelize across languages
3. **Add more languages** - Expand beyond Spanish
4. **Optimize costs** - Explore alternative TTS/translation APIs
5. **Implement caching** - Reduce redundant API calls

---

## Related Documentation

- `../audiox-synthesis-core/` - Audio generation engine
- `../audiox-orchestration-patterns/` - Production pipeline patterns
- `../audiox-mito-reference/` - Full production example
- `../../canon_boris.md` - Parallel Strike execution
- `../../deploy/` - Multi-venture deployment system

---

**Last Updated:** 2026-01-16
**Integration Status:** Template for operationTorque localization workflows
**Priority:** MEDIUM - Enables multi-language venture support
