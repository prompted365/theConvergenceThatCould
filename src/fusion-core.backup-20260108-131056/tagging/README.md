# Auto-Tagging System

## Overview

The Auto-Tagging System for operationTorque automatically tags signals with appropriate context (venture, project, stakeholder) using multiple signals to determine context with high confidence. The system learns from user corrections and improves over time.

## Key Features

- **Multi-Signal Context Detection**: Uses screen content, meetings, files, and commits to detect context
- **High Confidence Tagging**: Confidence scoring ensures accurate automatic tagging
- **Machine Learning**: Learns from user corrections and improves accuracy over time
- **Entity-Based Tagging**: Automatically tags people, decisions, blockers, and commitments
- **Hierarchical Structure**: Supports parent-child tag relationships
- **Performance Optimized**: Tag assignment < 50ms, batch tagging 100 signals < 1 second

## Core Components

### 1. AutoTagger

Main tagging engine that orchestrates all tagging operations.

```typescript
import { AutoTagger } from './tagging/AutoTagger.js';
import { ContextualSignal } from './context/ContextPersistence.js';

// Initialize
const autoTagger = new AutoTagger({
  contextual: {
    min_confidence_threshold: 0.6,
    enable_learning: true,
    enable_suggestions: true
  }
});

// Tag a signal
const signal: ContextualSignal = {
  id: 'signal-123',
  scope: { venture: 'sunlink' },
  timestamp: new Date().toISOString(),
  source: 'screenpipe',
  content: 'Working on solar CRM integration'
};

const result = await autoTagger.tagSignal(signal);
console.log(`Tagged with ${result.tags.length} tags`);
console.log(`Confidence: ${result.confidence}`);
console.log(`Processing time: ${result.processing_time_ms}ms`);
```

### 2. ContextualTagger

Context-aware tagging using multiple detection signals.

```typescript
import { ContextualTagger } from './tagging/ContextualTagger.js';
import { StreamSignal } from './correlate/types.js';

const contextualTagger = new ContextualTagger();

// Detect contextual tags
const signal: StreamSignal = {
  id: 'signal-456',
  timestamp: new Date(),
  source: 'screenpipe',
  metadata: { /* ... */ },
  content: {
    text: 'Meeting with John about Sunlink deployment',
    entities: [
      { type: 'person', value: 'John', confidence: 0.9 }
    ]
  },
  context: {},
  temporal: {},
  correlation_hints: {}
};

const contextResult = await contextualTagger.detectContextualTags(signal);
console.log('Detected context:', contextResult.primary_context);
console.log('Suggested tags:', contextResult.suggested_tags);
console.log('Auto-assigned tags:', contextResult.auto_assigned_tags);
```

### 3. EntityTagger

Specialized tagging for entities (people, decisions, blockers, commitments).

```typescript
import { EntityTagger } from './tagging/EntityTagger.js';

const entityTagger = new EntityTagger();

// Tag from text
const text = `
  Decision: We'll move forward with the new solar analytics dashboard.
  John Doe will lead the implementation.
  Blocked by: API rate limits on GoHighLevel.
  Commitment: Launch by end of Q1.
`;

const { tags, entities } = await entityTagger.tagFromEntities(text);

console.log(`Found ${entities.people.length} people`);
console.log(`Found ${entities.decisions.length} decisions`);
console.log(`Found ${entities.blockers.length} blockers`);
console.log(`Found ${entities.commitments.length} commitments`);
```

### 4. TagHierarchy

Manages hierarchical tag structures.

```typescript
import { TagHierarchy } from './tagging/TagHierarchy.js';

const hierarchy = new TagHierarchy();

// Create venture tag (root)
const sunlinkTag = await autoTagger.createTag(
  'sunlink',
  'venture',
  'context'
);

// Add to hierarchy
const sunlinkNode = hierarchy.addTag(sunlinkTag);

// Create project tag as child
const crmTag = await autoTagger.createTag(
  'solar-crm',
  'project',
  'context'
);

hierarchy.addTag(crmTag, sunlinkTag.id);

// Get descendants
const allProjects = hierarchy.getDescendants(sunlinkTag.id);
console.log(`Sunlink has ${allProjects.length} sub-projects`);

// Get path
const path = hierarchy.getTagPath(crmTag.id);
console.log(`Path: ${path}`); // "sunlink > solar-crm"
```

### 5. TagSuggester

ML-based tag suggestions with learning.

```typescript
import { TagSuggester } from './tagging/TagSuggester.js';

const suggester = new TagSuggester();

// Generate suggestions
const suggestions = await suggester.generateSuggestions(
  signal,
  currentTags,
  availableTags
);

console.log('Suggestions:');
suggestions.forEach(suggestion => {
  console.log(`- ${suggestion.tag.name} (${Math.round(suggestion.confidence * 100)}%)`);
  console.log(`  Reasoning: ${suggestion.reasoning}`);
});

// Learn from corrections
await suggester.learnFromCorrection({
  signal_id: 'signal-123',
  timestamp: new Date(),
  action: 'added',
  original_tags: ['sunlink'],
  corrected_tags: ['sunlink', 'solar-crm'],
  context: { venture: 'sunlink' }
});

// Get statistics
const stats = suggester.getStatistics();
console.log(`Acceptance rate: ${Math.round(stats.acceptance_rate * 100)}%`);
console.log(`Learned patterns: ${stats.learned_patterns}`);
```

### 6. TagValidator

Validates and cleans tags.

```typescript
import { TagValidator } from './tagging/TagValidator.js';

const validator = new TagValidator();

// Register existing tags
validator.registerTags(existingTags);

// Validate a new tag
const result = validator.validateTag(newTag, strictMode);

if (!result.valid) {
  console.log('Validation errors:');
  result.errors.forEach(error => console.log(`- ${error}`));
}

if (result.warnings.length > 0) {
  console.log('Warnings:');
  result.warnings.forEach(warning => console.log(`- ${warning}`));
}

// Auto-fix issues
if (result.canAutoFix) {
  const fixedTag = validator.autoFix(newTag);
  console.log('Tag fixed automatically');
}

// Find similar tags
const similar = validator.findSimilarTags('sunlnk'); // typo
console.log('Did you mean:', similar[0]?.name); // "sunlink"
```

## Batch Operations

### Batch Tagging

```typescript
// Tag multiple signals in parallel
const batchResult = await autoTagger.batchTag({
  signal_ids: ['signal-1', 'signal-2', 'signal-3', /* ... */],
  mode: 'auto',
  context_hint: { venture: 'sunlink' },
  max_parallel: 10
});

console.log(`Processed: ${batchResult.processed}/${batchResult.total}`);
console.log(`Success: ${batchResult.successful}`);
console.log(`Failed: ${batchResult.failed}`);
console.log(`Average confidence: ${Math.round(batchResult.average_confidence * 100)}%`);
console.log(`Processing time: ${batchResult.processing_time_ms}ms`);
```

### Batch Validation

```typescript
const { valid, invalid, fixable } = validator.validateBatch(tags, strictMode);

console.log(`Valid: ${valid.length}`);
console.log(`Invalid: ${invalid.length}`);
console.log(`Auto-fixable: ${fixable.length}`);

// Fix all fixable tags
const fixed = fixable.map(tag => validator.autoFix(tag));
```

## Learning & Training

### Learning from Corrections

```typescript
// User corrects automatic tags
await autoTagger.correctTags(
  'signal-123',
  ['sunlink'], // Original tags
  ['sunlink', 'solar-crm', 'john-doe'], // Corrected tags
  { venture: 'sunlink', project: 'solar-crm' },
  'Added project and person context'
);

// System learns patterns
// After enough corrections, it will automatically apply learned patterns
```

### Pattern Detection

```typescript
// Get learned patterns
const patterns = suggester.getBestPatterns(0.7); // min 70% accuracy

patterns.forEach(pattern => {
  console.log(`Pattern: ${pattern.description}`);
  console.log(`Accuracy: ${Math.round(pattern.accuracy * 100)}%`);
  console.log(`Occurrences: ${pattern.occurrences}`);
});
```

## Query & Search

### Query Tags

```typescript
// Search tags by criteria
const queryResult = await autoTagger.queryTags({
  text: 'solar',
  types: ['project', 'venture'],
  categories: ['context'],
  min_confidence: 0.7,
  context: { venture: 'sunlink' },
  limit: 10
});

console.log(`Found ${queryResult.total} tags in ${queryResult.processing_time_ms}ms`);
queryResult.tags.forEach(tag => {
  console.log(`- ${tag.name} (${tag.type})`);
});
```

### Get Tags for Signal

```typescript
// Get all tags assigned to a signal
const signalTags = autoTagger.getTagsForSignal('signal-123');
console.log('Tags:', signalTags.map(t => t.name).join(', '));
```

## Statistics & Monitoring

### Tag Statistics

```typescript
const stats = autoTagger.getStatistics();

console.log('=== Tag Statistics ===');
console.log(`Total tags: ${stats.total_tags}`);
console.log(`Total assignments: ${stats.total_assignments}`);
console.log(`Average confidence: ${Math.round(stats.average_confidence * 100)}%`);
console.log(`Correction rate: ${Math.round(stats.correction_rate * 100)}%`);
console.log(`Learned patterns: ${stats.learning_patterns}`);

console.log('\nMost used tags:');
stats.most_used_tags.slice(0, 5).forEach(({ tag, count }) => {
  console.log(`- ${tag.name}: ${count} uses`);
});
```

### Performance Monitoring

```typescript
// Monitor tagging performance
const startTime = Date.now();
const result = await autoTagger.tagSignal(signal);
const duration = Date.now() - startTime;

if (duration > 50) {
  console.warn(`Slow tagging: ${duration}ms (target: < 50ms)`);
}
```

## Command Palette Integration

The tagging system is integrated with the CommandPalette for easy access:

### Available Commands

- **Cmd+Shift+Y**: Show Auto-Tagged Items
- **Cmd+Alt+Y**: Review Tag Suggestions
- **Cmd+Alt+T**: Search Tags
- **Tags > Train Tagger on Current Context**: Teach the system
- **Tags > Show Tag Statistics**: View accuracy and usage
- **Tags > Manage Tag Hierarchy**: Organize tag relationships
- **Tags > Validate All Tags**: Check tag quality
- **Tags > Show Learning Report**: View learned patterns
- **Tags > Batch Retag Signals**: Retag multiple signals
- **Tags > Export/Import**: Backup and restore tags

## Configuration

### AutoTagger Configuration

```typescript
const config: AutoTaggerConfig = {
  contextual: {
    venture_weight: 1.5,
    project_weight: 1.3,
    stakeholder_weight: 1.2,
    entity_weight: 1.0,
    historical_weight: 0.8,
    min_confidence_threshold: 0.6,
    max_tags_per_signal: 10,
    enable_learning: true,
    enable_suggestions: true
  },
  performance: {
    max_processing_time_ms: 50,
    enable_caching: true,
    cache_ttl_minutes: 60,
    batch_size: 100
  },
  entity_extraction: {
    min_confidence: 0.7,
    extract_people: true,
    extract_projects: true,
    extract_decisions: true,
    extract_blockers: true,
    extract_commitments: true
  },
  learning: {
    enabled: true,
    min_correction_count: 3,
    pattern_detection_window_days: 30,
    auto_apply_learned_patterns: true
  },
  validation: {
    enabled: true,
    strict_mode: false,
    validate_duplicates: true,
    validate_hierarchy: true
  }
};

const autoTagger = new AutoTagger(config);
```

## Performance Targets

The system is designed to meet these performance requirements:

- ✅ Tag assignment: < 50ms per signal
- ✅ Batch tagging: 100 signals < 1 second (10ms per signal)
- ✅ Tag suggestion: < 100ms
- ✅ Support 10,000+ unique tags
- ✅ Cache-enabled for repeated queries
- ✅ Parallel batch processing

## Best Practices

1. **Enable Learning**: Always enable learning mode for continuous improvement
2. **Provide Context Hints**: Supply context hints when available for better accuracy
3. **Correct Mistakes**: Correct wrong tags immediately - the system learns from corrections
4. **Use Batch Operations**: Process multiple signals in batches for better performance
5. **Monitor Statistics**: Regularly check statistics to ensure high accuracy
6. **Validate Tags**: Run validation periodically to maintain tag quality
7. **Hierarchical Organization**: Use tag hierarchy for better organization
8. **Cache Management**: Clear cache periodically if memory is a concern

## Example: Complete Workflow

```typescript
import { AutoTagger, ContextualTagger, EntityTagger, TagHierarchy } from './tagging';

// 1. Initialize system
const autoTagger = new AutoTagger();
const contextualTagger = new ContextualTagger();
const entityTagger = new EntityTagger();
const hierarchy = new TagHierarchy();

// 2. Receive a signal
const signal = {
  id: 'signal-789',
  timestamp: new Date().toISOString(),
  scope: {},
  source: 'meetgeek',
  content: {
    text: 'Meeting with Sarah about Sunlink solar CRM. Decided to prioritize API integration. Blocked by rate limits.'
  }
};

// 3. Auto-tag the signal
const result = await autoTagger.tagSignal(signal);
console.log('Auto-tagged with:', result.tags.map(t => t.name));

// 4. Extract entities
const { tags: entityTags, entities } = await entityTagger.tagFromEntities(
  signal.content.text
);
console.log('Found entities:', entities);

// 5. Get context-aware suggestions
const contextResult = await contextualTagger.detectContextualTags(signal);
console.log('Detected context:', contextResult.primary_context);

// 6. Review and correct if needed
if (result.confidence < 0.8) {
  // Show suggestions to user
  console.log('Low confidence, suggesting:', result.suggestions);

  // User makes corrections
  await autoTagger.correctTags(
    signal.id,
    result.tags.map(t => t.id),
    ['sunlink', 'solar-crm', 'sarah', 'api-integration'],
    contextResult.primary_context
  );
}

// 7. View statistics
const stats = autoTagger.getStatistics();
console.log(`System accuracy: ${Math.round(stats.average_confidence * 100)}%`);
console.log(`Learning patterns: ${stats.learning_patterns}`);
```

## Troubleshooting

### Low Confidence Scores

If tags have low confidence:
- Provide explicit context hints
- Add more training data through corrections
- Check if entity extraction is working correctly
- Verify signal content quality

### Slow Performance

If tagging is slow:
- Enable caching
- Increase batch size for batch operations
- Reduce max_tags_per_signal
- Check if validation is in strict mode

### Incorrect Tags

If tags are incorrect:
- Correct them immediately - system will learn
- Check confidence threshold (may be too low)
- Review learned patterns for conflicts
- Validate tag hierarchy for circular references

## API Reference

See individual component files for detailed API documentation:
- `types.ts` - All type definitions
- `AutoTagger.ts` - Main tagging engine
- `ContextualTagger.ts` - Context-aware tagging
- `EntityTagger.ts` - Entity-based tagging
- `TagHierarchy.ts` - Hierarchical management
- `TagSuggester.ts` - ML suggestions
- `TagValidator.ts` - Validation and cleaning
