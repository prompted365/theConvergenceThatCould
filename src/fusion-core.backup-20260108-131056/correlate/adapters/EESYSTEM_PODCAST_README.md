# EESystem Podcast Adapter

## Overview

The EESystem Podcast Adapter integrates Everything's Energy podcast episodes into the operationTorque correlation engine. It connects to the existing `eesystem-podcast-pipeline-prod` SQLite database and transforms podcast episodes into normalized `StreamSignal` objects for correlation with other data streams (meetings, GitHub activity, file changes, etc.).

## Features

- **SQLite Database Integration**: Connects to existing podcast pipeline database using better-sqlite3
- **Episode to Signal Transformation**: Converts podcast episodes into normalized StreamSignal format
- **Entity Extraction**: Automatically extracts people, topics, URLs, and other entities
- **Guest Detection**: Identifies podcast guests from metadata and descriptions
- **Topic Classification**: Detects topics like energy-healing, consciousness, holistic-health, etc.
- **Keyword Extraction**: Extracts significant keywords from titles and descriptions
- **Incremental Sync**: Only fetches new episodes since last sync
- **Search Functionality**: Search episodes by text, guest, or episode number
- **RSS Feed Ready**: Built on top of existing RSS feed infrastructure

## Installation

1. Add better-sqlite3 dependency (already added to package.json):

```json
{
  "dependencies": {
    "better-sqlite3": "^11.8.1"
  },
  "devDependencies": {
    "@types/better-sqlite3": "^7.6.12"
  }
}
```

2. Install dependencies:

```bash
npm install
```

## Database Schema

The adapter reads from the `eeshow_anth` table with the following structure:

```sql
CREATE TABLE eeshow_anth (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guid TEXT NOT NULL UNIQUE,
  title TEXT,
  link TEXT,
  description_html TEXT,
  content_html TEXT,
  pub_date_rfc822 TEXT,
  pub_date TEXT,
  author TEXT,
  episode_number INTEGER,
  episode_type TEXT,
  explicit INTEGER DEFAULT 0,
  duration_raw TEXT,
  duration_seconds INTEGER,
  audio_url TEXT,
  audio_length INTEGER,
  audio_type TEXT,
  image_url TEXT,
  keywords TEXT,
  people_json TEXT,
  transcript_url TEXT,
  transcript_type TEXT,
  chapters_url TEXT,
  chapters_type TEXT,
  content_hash TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT
);
```

## Usage

### Basic Usage

```typescript
import { EESystemPodcastAdapter } from './adapters/eesystem-podcast-adapter.js';

// Initialize adapter (uses default database path)
const adapter = new EESystemPodcastAdapter();
await adapter.initialize();

// Fetch recent episodes
const signals = await adapter.fetchSignals(undefined, 10);

// Search episodes
const results = await adapter.searchEpisodes('energy healing', 5);

// Get specific episode
const episode = await adapter.getEpisodeByNumber(13);

// Get stats
const stats = await adapter.getStats();
console.log(`Total episodes: ${stats.total_episodes}`);

// Cleanup
await adapter.cleanup();
```

### Custom Database Path

```typescript
const adapter = new EESystemPodcastAdapter('/path/to/custom/pipeline.db');
await adapter.initialize();
```

### Integration with Correlation Engine

```typescript
import { CorrelationEngine } from '../correlation-engine.js';
import { ContextPersistence } from '../../context/ContextPersistence.js';
import { EESystemPodcastAdapter } from './adapters/eesystem-podcast-adapter.js';

// Initialize context persistence
const contextPersistence = new ContextPersistence('./data/context');

// Create correlation engine
const engine = new CorrelationEngine(contextPersistence);

// Register podcast adapter
const podcastAdapter = new EESystemPodcastAdapter();
await engine.registerAdapter(podcastAdapter);

// Start engine
await engine.start();

// Fetch and correlate signals
await engine.fetchAllSignals();
const correlations = await engine.correlateAllSignals();
```

### Using initializeCorrelationSystem

```typescript
import { initializeCorrelationSystem } from '../index.js';

const { engine, bridge } = await initializeCorrelationSystem({
  podcast_db_path: '/Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db',
  github: {
    token: process.env.GITHUB_TOKEN,
    owner: 'your-org',
    repos: ['repo1', 'repo2']
  }
});

// Now all adapters are registered and ready
```

## API Reference

### EESystemPodcastAdapter

#### Constructor

```typescript
constructor(dbPath?: string)
```

Creates a new podcast adapter instance.

- `dbPath`: Optional path to SQLite database (defaults to eesystem-podcast-pipeline-prod location)

#### Methods

##### `initialize(): Promise<void>`

Initializes the adapter and connects to the database.

##### `fetchSignals(since?: Date, limit?: number): Promise<StreamSignal[]>`

Fetches podcast episodes as StreamSignals.

- `since`: Optional date to fetch episodes since
- `limit`: Maximum number of episodes to fetch (default: 50)
- Returns: Array of StreamSignal objects

##### `fetchNewEpisodes(): Promise<StreamSignal[]>`

Fetches only new episodes since last sync.

##### `searchEpisodes(searchText: string, limit?: number): Promise<StreamSignal[]>`

Searches episodes by text in title, description, content, or keywords.

- `searchText`: Text to search for
- `limit`: Maximum number of results (default: 20)
- Returns: Array of matching StreamSignal objects

##### `getEpisodeByNumber(episodeNumber: number): Promise<StreamSignal | null>`

Gets a specific episode by its episode number.

##### `getEpisodesByGuest(guestName: string): Promise<StreamSignal[]>`

Finds all episodes featuring a specific guest.

##### `getStats(): Promise<Stats>`

Returns database statistics:

```typescript
{
  total_episodes: number;
  total_duration_hours: number;
  episode_count_by_month: Array<{ month: string; count: number }>;
  latest_episode: { number: number; title: string; date: string } | null;
}
```

##### `getHealth(): Promise<StreamHealth>`

Returns health status of the adapter.

##### `cleanup(): Promise<void>`

Closes database connection and cleans up resources.

## Signal Structure

Each podcast episode is transformed into a StreamSignal with:

### Metadata
- Source: `eesystem-podcast`
- Source ID: Episode GUID
- Confidence: 0.95 (high quality)
- Raw payload: Episode metadata (episode number, duration, URLs, etc.)

### Content
- Text: Combined episode title, description, and content
- Entities: Extracted people, topics, URLs
- Keywords: Significant words from title and description
- Sentiment: Positive/negative/neutral based on content

### Context
- Scope: `{ venture: 'eesystem', project: 'podcast' }`
- Participants: Host and guests
- Artifacts: Audio URL, transcript URL, episode link
- Location: Episode web link

### Temporal
- Duration: Episode duration in seconds
- Start time: Publication date
- End time: Publication date + duration
- Timezone: UTC

### Correlation Hints
- Project markers: `['eesystem', 'podcast', 'everythings-energy']`
- Thread markers: Episode number, GUID, detected topics
- Related signals: Empty (filled by correlation engine)

## Entity Extraction

The adapter automatically extracts:

1. **People**: Host and guests from metadata and description
2. **Topics**: Energy-healing, consciousness, holistic-health, spirituality, quantum, relationships, transformation, emotions, mindset
3. **URLs**: Links from episode content
4. **Keywords**: Significant words (stop words filtered)

## Example Outputs

### Sample Signal

```json
{
  "id": "a1b2c3d4e5f6g7h8",
  "timestamp": "2025-12-04T04:15:25-08:00",
  "source": "eesystem-podcast",
  "metadata": {
    "confidence": 0.95,
    "sourceId": "transistor-guid-123",
    "raw_payload": {
      "episode_number": 13,
      "duration_seconds": 4007,
      "transcript_url": "https://share.transistor.fm/...",
      "audio_url": "https://...",
      "link": "https://..."
    }
  },
  "content": {
    "text": "Episode 13: How To Tap Into Your Body's Wisdom...",
    "entities": [
      { "type": "person", "value": "Michael Scalar", "confidence": 1.0 },
      { "type": "project", "value": "consciousness", "confidence": 0.7 }
    ],
    "keywords": ["body", "wisdom", "healing", "energy", "awareness"],
    "sentiment": "positive"
  },
  "context": {
    "scope": { "venture": "eesystem", "project": "podcast" },
    "participants": ["Michael Scalar"],
    "artifacts": ["https://audio.url", "https://transcript.url"],
    "location": "https://episode.link"
  },
  "temporal": {
    "duration_seconds": 4007,
    "start_time": "2025-12-04T04:15:25-08:00",
    "end_time": "2025-12-04T05:22:12-08:00",
    "timezone": "UTC"
  }
}
```

## Testing

Run the test file to verify the adapter:

```bash
npm run build
node dist/fusion-core/correlate/adapters/eesystem-podcast-test.js
```

Or with ts-node:

```bash
ts-node src/fusion-core/correlate/adapters/eesystem-podcast-test.ts
```

## Integration Examples

See:
- `eesystem-podcast-test.ts` - Quick verification test
- `eesystem-podcast-example.ts` - Comprehensive usage examples

## Correlation Patterns

The adapter enables correlation of podcast episodes with:

1. **Meetings**: Find meetings that discuss topics from podcast episodes
2. **GitHub Activity**: Correlate code changes with podcast content themes
3. **File Changes**: Track when podcast-related documents are edited
4. **Screen Activity**: Detect when team members are researching podcast topics

Example correlations:
- Podcast episode on "energy healing" → Meeting about EESystem products → GitHub commit in health module
- Guest appearance → Follow-up email → Calendar event → File updates

## Performance

- **Database reads**: Fast (indexed queries)
- **Signal transformation**: ~50ms per episode
- **Search**: Sub-second for text searches
- **Incremental sync**: Only fetches new episodes

## Error Handling

The adapter includes comprehensive error handling:
- Database connection failures
- Missing or corrupted data
- Invalid JSON in people_json field
- Graceful degradation for missing fields

## Future Enhancements

Potential improvements:
- [ ] RSS feed fetching (call Python script)
- [ ] Transcript content analysis
- [ ] Chapter markers integration
- [ ] Guest social media links
- [ ] Episode thumbnail analysis
- [ ] Sentiment analysis on transcripts
- [ ] Topic clustering across episodes

## Related Files

- `/Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db` - SQLite database
- `/Users/breydentaylor/eesystem-podcast-pipeline-prod/tools/data_import/eeshow_rss_import.py` - RSS importer
- `src/fusion-core/correlate/types.ts` - Type definitions
- `src/fusion-core/correlate/correlation-engine.ts` - Correlation engine
- `src/fusion-core/correlate/persistence-bridge.ts` - Context persistence

## License

Part of the operationTorque project.
