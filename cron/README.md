# EESystem Podcast Weekly RSS Sync

Automated cron job system for synchronizing the Everything's Energy podcast feed with operationTorque's correlation engine.

## Overview

This system runs every Thursday at 10 AM to:
1. Fetch latest episodes from RSS feed
2. Update the pipeline.db database
3. Trigger correlation with existing signals
4. Auto-tag episodes with relevant context
5. Detect patterns across episodes
6. Log all activities for monitoring

## Files

```
/Users/breydentaylor/operationTorque/
├── cron/
│   ├── eesystem-weekly.sh           # Main cron script
│   └── README.md                     # This file
├── logs/
│   └── eesystem-cron.log            # Execution logs
└── src/fusion-core/
    ├── correlate/
    │   └── trigger-eesystem.ts      # Correlation trigger
    ├── tagging/
    │   └── auto-tag-podcast.ts      # Auto-tagging script
    └── patterns/
        └── detect-podcast-patterns.ts # Pattern detection
```

## Installation

### 1. Install Dependencies

Make sure you have the required dependencies installed:

```bash
cd /Users/breydentaylor/operationTorque
npm install better-sqlite3 @types/better-sqlite3
```

### 2. Verify Scripts Are Executable

```bash
chmod +x /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh
```

### 3. Install Cron Job

Open your crontab for editing:

```bash
crontab -e
```

Add the following line to run every Thursday at 10 AM:

```cron
# EESystem Podcast Weekly RSS Sync - Every Thursday at 10 AM
0 10 * * 4 /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh >> /Users/breydentaylor/operationTorque/logs/eesystem-cron.log 2>&1
```

Save and exit. Verify the cron job was installed:

```bash
crontab -l
```

### 4. Set Environment Variables (Optional)

To receive email notifications on failure, set the notification email:

```bash
# Add to your ~/.zshrc or ~/.bashrc
export EESYSTEM_NOTIFICATION_EMAIL="your-email@example.com"
```

## Manual Execution

### Run the Complete Pipeline

Execute the full pipeline manually:

```bash
/Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh
```

### Run Individual Components

Execute specific components separately:

#### 1. Correlation Trigger

```bash
cd /Users/breydentaylor/operationTorque
npx ts-node src/fusion-core/correlate/trigger-eesystem.ts

# With date filter
npx ts-node src/fusion-core/correlate/trigger-eesystem.ts --since "2024-01-01"

# Specific episode
npx ts-node src/fusion-core/correlate/trigger-eesystem.ts --episode-id 123
```

#### 2. Auto-Tagging

```bash
cd /Users/breydentaylor/operationTorque
npx ts-node src/fusion-core/tagging/auto-tag-podcast.ts

# With date filter
npx ts-node src/fusion-core/tagging/auto-tag-podcast.ts --since "2024-01-01"
```

#### 3. Pattern Detection

```bash
cd /Users/breydentaylor/operationTorque
npx ts-node src/fusion-core/patterns/detect-podcast-patterns.ts

# Custom analysis window (days)
npx ts-node src/fusion-core/patterns/detect-podcast-patterns.ts --window 90
```

## Monitoring

### View Recent Logs

```bash
tail -f /Users/breydentaylor/operationTorque/logs/eesystem-cron.log
```

### View Last 50 Lines

```bash
tail -n 50 /Users/breydentaylor/operationTorque/logs/eesystem-cron.log
```

### Search for Errors

```bash
grep -i error /Users/breydentaylor/operationTorque/logs/eesystem-cron.log
```

### Check Last Run Status

```bash
tail -n 20 /Users/breydentaylor/operationTorque/logs/eesystem-cron.log | grep -E "(Starting|completed|failed)"
```

### View Log Rotation

The log file is automatically rotated when it reaches 50MB:

```bash
ls -lh /Users/breydentaylor/operationTorque/logs/eesystem-cron.log*
```

## Testing

### Test Without Cron

Run the script directly to test functionality:

```bash
/Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh
```

Expected output:
```
[INFO] Starting EESystem Weekly RSS Sync
[INFO] Checking dependencies...
[SUCCESS] All dependencies present
[INFO] Fetching RSS feed from https://feeds.transistor.fm/everythings-energy...
[SUCCESS] RSS feed imported successfully (3s)
[INFO] Triggering operationTorque correlation...
[SUCCESS] Correlation completed (5s)
[INFO] Auto-tagging new episodes...
[SUCCESS] Auto-tagging completed (2s)
[INFO] Detecting patterns across episodes...
[SUCCESS] Pattern detection completed (4s)
[SUCCESS] All steps completed successfully!
```

### Test Individual TypeScript Components

```bash
# Test correlation
npx ts-node src/fusion-core/correlate/trigger-eesystem.ts --since "2024-01-01"

# Test tagging
npx ts-node src/fusion-core/tagging/auto-tag-podcast.ts --since "2024-01-01"

# Test pattern detection
npx ts-node src/fusion-core/patterns/detect-podcast-patterns.ts --window 30
```

### Verify Database Connection

```bash
sqlite3 /Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db "SELECT COUNT(*) FROM eeshow_anth;"
```

## Troubleshooting

### Script Doesn't Run

1. **Check if cron service is running:**
   ```bash
   # On macOS
   launchctl list | grep cron
   ```

2. **Check cron permissions (macOS):**
   - Go to System Preferences → Security & Privacy → Privacy → Full Disk Access
   - Add `/usr/sbin/cron` to the list

3. **Verify script permissions:**
   ```bash
   ls -la /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh
   # Should show: -rwxr-xr-x
   ```

### Lock File Issues

If the script reports a lock file exists:

```bash
# Remove stale lock file
rm -f /Users/breydentaylor/operationTorque/cron/.eesystem-sync.lock

# Check for running instances
ps aux | grep eesystem-weekly
```

### Database Connection Errors

```bash
# Verify database exists
ls -la /Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db

# Check permissions
chmod 644 /Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db

# Test connection
sqlite3 /Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db ".tables"
```

### TypeScript Compilation Errors

```bash
# Rebuild TypeScript
cd /Users/breydentaylor/operationTorque
npm run build

# Or use ts-node directly
npx ts-node --version
```

### Missing Dependencies

```bash
# Reinstall dependencies
cd /Users/breydentaylor/operationTorque
npm install

# Check for missing packages
npm ls better-sqlite3
npm ls sqlite3
```

## Configuration

### Adjust Schedule

Edit the crontab to change the schedule:

```bash
crontab -e
```

Common cron schedules:
```cron
# Every day at 10 AM
0 10 * * * /path/to/script

# Every Monday at 9 AM
0 9 * * 1 /path/to/script

# Twice a week (Monday and Thursday at 10 AM)
0 10 * * 1,4 /path/to/script

# Every 6 hours
0 */6 * * * /path/to/script
```

### Adjust Log Rotation

Edit the script to change log rotation size:

```bash
nano /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh

# Find and modify this line:
readonly MAX_LOG_SIZE_MB=50  # Change to desired size
```

### Adjust Timeouts

By default, each component has a timeout. Modify the script if needed:

```bash
# Add timeout to individual commands
timeout 300 npx ts-node src/fusion-core/correlate/trigger-eesystem.ts
```

## Architecture

### Data Flow

```
┌─────────────────┐
│  RSS Feed       │
│  (Transistor)   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  pipeline.db    │
│  (SQLite)       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Correlation    │
│  Engine         │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
┌────────┐ ┌────────┐
│ Tagger │ │Pattern │
│        │ │Detector│
└────────┘ └────────┘
```

### Component Responsibilities

1. **eesystem-weekly.sh**
   - Orchestrates the entire pipeline
   - Handles errors and logging
   - Prevents concurrent runs with lock file
   - Rotates logs automatically
   - Sends notifications on failure

2. **trigger-eesystem.ts**
   - Connects to pipeline.db
   - Fetches new episodes
   - Transforms to StreamSignals
   - Correlates with existing signals
   - Builds unified timeline

3. **auto-tag-podcast.ts**
   - Tags episodes with categories
   - Extracts topics and entities
   - Classifies episode types
   - Stores tags in database
   - Provides statistics

4. **detect-podcast-patterns.ts**
   - Analyzes guest patterns
   - Detects topic evolution
   - Identifies temporal trends
   - Finds narrative patterns
   - Discovers cross-venture connections

## Performance

### Expected Execution Times

- RSS Import: < 5 seconds
- Correlation: < 10 seconds (depends on signal count)
- Auto-tagging: < 5 seconds
- Pattern detection: < 10 seconds

**Total pipeline: < 30 seconds**

### Optimization Tips

1. **Limit lookback window** for faster processing:
   ```bash
   npx ts-node src/fusion-core/correlate/trigger-eesystem.ts --since "2024-01-01"
   ```

2. **Run components in parallel** (advanced):
   ```bash
   npx ts-node src/fusion-core/tagging/auto-tag-podcast.ts &
   npx ts-node src/fusion-core/patterns/detect-podcast-patterns.ts &
   wait
   ```

3. **Cache results** by using the correlation engine's built-in caching

## Integration with operationTorque

### Correlation Engine

Episodes are correlated with:
- MeetGeek meeting transcripts
- GitHub commits and PRs
- Filesystem changes
- Screenpipe activity

### Context Detection

Episodes automatically link to:
- Venture context (based on topics)
- Stakeholder relationships (guest network)
- Project artifacts (mentioned companies/technologies)

### Pattern Library

Detected patterns are added to:
- Cross-venture pattern library
- Solution pattern catalog
- Relationship graph

### Command Palette

Access podcast data via operationTorque command palette:
- `podcast-sync-rss` - Manually sync RSS
- `podcast-process-episode` - Process specific episode
- `podcast-find-patterns` - Run pattern detection
- `podcast-guest-network` - View guest relationships

## Maintenance

### Weekly Tasks

1. Check log for errors:
   ```bash
   grep -i error /Users/breydentaylor/operationTorque/logs/eesystem-cron.log
   ```

2. Verify recent execution:
   ```bash
   tail -n 50 /Users/breydentaylor/operationTorque/logs/eesystem-cron.log
   ```

### Monthly Tasks

1. Review pattern detection results
2. Update tag categories if needed
3. Check database size and optimize if needed:
   ```bash
   sqlite3 /Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db "VACUUM;"
   ```

### Quarterly Tasks

1. Review and update correlation rules
2. Analyze pattern accuracy
3. Update guest classification logic
4. Archive old logs:
   ```bash
   gzip /Users/breydentaylor/operationTorque/logs/eesystem-cron.log.*
   ```

## Support

For issues or questions:
1. Check logs: `/Users/breydentaylor/operationTorque/logs/eesystem-cron.log`
2. Review this README
3. Check operationTorque documentation
4. Review docs/archive/EESYSTEM_PODCAST_INTEGRATION_PLAN.md (archived)

## Version History

- **v1.0.0** (2024-01-08)
  - Initial release
  - Weekly Thursday sync at 10 AM
  - Full correlation, tagging, and pattern detection
  - Comprehensive logging and error handling
