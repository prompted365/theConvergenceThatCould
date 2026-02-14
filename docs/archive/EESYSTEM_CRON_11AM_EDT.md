> **DEPRECATED**: Schedule now in `cron/CLAUDE.md`. Archived 2026-02-14.

# 📅 EESystem Podcast Cron - Thursday 11 AM EDT

## Updated Schedule Configuration

The EESystem podcast RSS sync has been configured to run every **Thursday at 11:00 AM EDT**.

### Cron Expression
```bash
0 11 * * 4 /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh
```

### Time Zone Handling

#### For EDT (Eastern Daylight Time) - March to November
```bash
# 11 AM EDT = 15:00 UTC
0 15 * * 4 /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh
```

#### For EST (Eastern Standard Time) - November to March
```bash
# 11 AM EST = 16:00 UTC
0 16 * * 4 /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh
```

### System Time Zone Configuration

To ensure the cron job runs at the correct time regardless of your system's time zone:

#### Option 1: Set System Time Zone
```bash
# Check current timezone
date +%Z

# Set to Eastern time (if needed)
sudo ln -sf /usr/share/zoneinfo/America/New_York /etc/localtime
```

#### Option 2: Use Environment Variable in Crontab
```bash
# Edit crontab
crontab -e

# Add at the top of the file
TZ=America/New_York

# Then your cron job
0 11 * * 4 /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh
```

### Installation Command

```bash
# Quick install with correct time
(crontab -l 2>/dev/null | grep -v "eesystem-weekly"; echo "0 11 * * 4 /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh") | crontab -
```

### Verification

```bash
# Check if installed correctly
crontab -l | grep eesystem

# Expected output:
# 0 11 * * 4 /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh
```

### Next Run Calculation

```bash
# See when the job will run next
npx ts-node -e "
const next = new Date();
next.setHours(11, 0, 0, 0);
const day = next.getDay();
const daysUntilThursday = (4 - day + 7) % 7 || 7;
next.setDate(next.getDate() + daysUntilThursday);
console.log('Next run:', next.toLocaleString('en-US', {
  timeZone: 'America/New_York',
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  timeZoneName: 'short'
}));
"
```

## Why 11 AM EDT?

### Strategic Timing
- **After morning meetings** - Avoids conflicts with typical 9-10 AM meetings
- **Before lunch** - Ensures processing completes before midday break
- **East Coast business hours** - Aligns with Michael Scalar's schedule
- **Thursday publication** - Matches typical podcast release schedule
- **Pre-weekend** - Allows time for review before weekend

### System Load Considerations
- Lower system load than early morning (2-3 AM) jobs
- Avoids conflict with daily correlation (2 AM)
- Separated from pattern analysis (Monday 3 AM)
- Interactive monitoring possible during business hours

## Scheduler Viewport Display

The job appears in the Scheduler Viewport as:

```
╭───────────────╮
│   Podcast     │
│  Thu 11:00    │
│   [idle]      │
╰───────────────╯
```

And in the timeline ribbons view:

```
Thu ━━━━[Podcast 11:00 EDT]━━━━━━━━━━━━━━━━━━━
```

## Manual Execution

To run the sync manually at any time:

```bash
# Direct execution
/Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh

# Via scheduler CLI
npx ts-node src/torque-ui/scheduler-cli.ts
# Then press 'R' and enter 'eesystem-weekly'

# Via Command Palette
Cmd+Shift+R  # Run scheduled job
# Select: EESystem Podcast RSS Sync
```

## Monitoring

### Check Last Run
```bash
# View last run timestamp
grep "Weekly sync complete" /Users/breydentaylor/operationTorque/logs/eesystem-cron.log | tail -1

# View latest results
cat /Users/breydentaylor/operationTorque/logs/eesystem-weekly-latest-result.json
```

### Live Monitoring During Run
```bash
# Watch the log file
tail -f /Users/breydentaylor/operationTorque/logs/eesystem-cron.log
```

### Scheduler Viewport
```bash
# Open interactive viewport
npx ts-node src/torque-ui/scheduler-cli.ts

# Or via Command Palette
Cmd+Shift+J
```

## Troubleshooting

### Job Not Running?
```bash
# Check if cron service is running
ps aux | grep cron

# Check crontab
crontab -l

# Test script directly
bash -x /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh
```

### Wrong Time?
```bash
# Check system time and timezone
date
timedatectl

# Check cron's understanding of time
echo "* * * * * date >> /tmp/crontest.log" | crontab -
sleep 120
cat /tmp/crontest.log
```

### Permission Issues?
```bash
# Ensure script is executable
chmod +x /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh

# Check file ownership
ls -la /Users/breydentaylor/operationTorque/cron/
```

---

**The EESystem podcast sync now runs every Thursday at 11:00 AM EDT, perfectly timed for business hours monitoring and integration with the weekly content pipeline.**