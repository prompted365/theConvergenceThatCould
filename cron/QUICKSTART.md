# EESystem Cron Job - Quick Start

## Install

```bash
cd /Users/breydentaylor/operationTorque/cron
./install-cron.sh
```

## Test

```bash
# Full pipeline
./eesystem-weekly.sh

# Individual components
cd /Users/breydentaylor/operationTorque
npx ts-node src/fusion-core/correlate/trigger-eesystem.ts
npx ts-node src/fusion-core/tagging/auto-tag-podcast.ts
npx ts-node src/fusion-core/patterns/detect-podcast-patterns.ts
```

## Monitor

```bash
# Live logs
tail -f /Users/breydentaylor/operationTorque/logs/eesystem-cron.log

# Last run
tail -n 50 /Users/breydentaylor/operationTorque/logs/eesystem-cron.log

# Errors only
grep -i error /Users/breydentaylor/operationTorque/logs/eesystem-cron.log
```

## Verify

```bash
# Check cron is installed
crontab -l | grep eesystem

# Check database
sqlite3 /Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db "SELECT COUNT(*) FROM eeshow_anth;"

# Check tags
sqlite3 /Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db "SELECT COUNT(*) FROM episode_tags;"
```

## Troubleshoot

```bash
# Remove lock file
rm -f /Users/breydentaylor/operationTorque/cron/.eesystem-sync.lock

# Check permissions
ls -la /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh

# Reinstall dependencies
cd /Users/breydentaylor/operationTorque
npm install
```

## Schedule

**Default**: Every Thursday at 10:00 AM

**Custom**: Edit crontab
```bash
crontab -e
# Then modify the schedule line
```

## Documentation

- Full guide: `/Users/breydentaylor/operationTorque/cron/README.md`
- Setup summary: `/Users/breydentaylor/operationTorque/EESYSTEM_CRON_SETUP.md`
- Integration plan: `/Users/breydentaylor/operationTorque/EESYSTEM_PODCAST_INTEGRATION_PLAN.md`
