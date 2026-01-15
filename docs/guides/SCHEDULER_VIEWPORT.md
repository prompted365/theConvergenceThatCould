# 🎯 operationTorque Scheduler Viewport

## A Unified Window into Streams and Fusion

The Scheduler Viewport provides real-time visibility into all scheduled jobs, signal streams, and fusion processes - combining Sankey-style flow visualization, DaisyDisk-esque radial views, and parallel time-aware ribbons.

## 🎨 Visualization Concepts

### 1. **Sankey Flow Diagram**
Shows signal flow from sources through fusion core to outputs:
```
MeetGeek    ━━━━━━━┓
                    ┃
Screenpipe  ═══════╬═══> Correlation Engine ═════> Timeline
                    ┃
Filesystem  ───────╫
                    ┃
GitHub      ·······╫···> Deduplication ········> Patterns
                    ┃
Podcast     ━━━━━━━┛
```

### 2. **DaisyDisk Radial View**
Circular representation of jobs and their relationships:
```
           SCHEDULED JOBS HUB
                  │
     ╭────────────┼────────────╮
     │            │            │
  Podcast     Correlation   Patterns
  Thu 11am    Daily 2am    Mon 3am
```

### 3. **Parallel Timeline Ribbons**
Week-view with time-awareness:
```
Sun ────────────────────────────
Mon ════════[Patterns 03:00]════
Tue ────────────────────────────
Wed ────────────────────────────
Thu ━━━━[Podcast 11:00 EDT]━━━━
Fri ────────────────────────────
Sat ────────────────────────────
```

## 📊 Components Created

### Core Module
**`src/fusion-core/scheduler/ScheduledJobsViewer.ts`**
- Manages all scheduled jobs
- Tracks stream health
- Generates ASCII visualizations
- Monitors signal flow rates
- Provides unified viewport

### CLI Interface
**`src/torque-ui/scheduler-cli.ts`**
- Interactive terminal UI
- Keyboard navigation
- Auto-refresh (5 seconds)
- Multiple view modes
- Job execution controls

### Command Palette Integration
**12 new scheduler commands:**
- `Cmd+Shift+J` - Open Scheduler Viewport
- `Cmd+Shift+H` - Show Stream Health
- `Cmd+Shift+R` - Run Job Manually
- Signal flow visualization
- Radial jobs view
- Timeline ribbons
- Job logs viewer
- Latest results
- Upcoming runs
- Stream statistics
- Correlation matrix

## 🚀 Usage

### Launch Viewport
```bash
# Interactive CLI
npx ts-node src/torque-ui/scheduler-cli.ts

# Or via Command Palette
Cmd+Shift+J
```

### Keyboard Controls
- `Space` - Refresh view
- `U` - Unified viewport
- `F` - Flow visualization
- `R` - Radial view
- `T` - Timeline ribbons
- `J` - Jobs list
- `S` - Stream health
- `L` - Latest logs
- `Q` - Quit

## 📅 Scheduled Jobs

### Currently Configured

| Job | Schedule | Description |
|---|---|---|
| **EESystem Podcast** | Thu 11:00 AM EDT | RSS feed sync and processing |
| **Daily Correlation** | Daily 2:00 AM | Cross-stream correlation sweep |
| **Pattern Analysis** | Mon 3:00 AM | Weekly pattern detection |

### Job Status Tracking
- Last run timestamp
- Next scheduled run
- Success/failure status
- Execution duration
- Output statistics

## 🌊 Stream Monitoring

### Active Streams
1. **MeetGeek** - Meeting transcripts
2. **Screenpipe** - OCR timeline
3. **Filesystem** - File changes
4. **GitHub** - Commits/PRs
5. **Podcast** - EESystem episodes

### Health Metrics
- Signal rate (per minute)
- Last signal timestamp
- Error rate percentage
- Average latency (ms)
- Status: 🟢 Healthy | 🟡 Degraded | 🔴 Offline | ⚫ Idle

## 🎯 Unified Viewport Display

The main viewport combines all visualizations:

```
╔══════════════════════════════════════════════════════════════════════╗
║                 OPERATIONTORQUE SCHEDULER VIEWPORT                    ║
╠══════════════════════════════════════════════════════════════════════╣
║                                                                        ║
║  📊 CURRENT STATUS                                                    ║
║  ├─ Active Streams: 4/5                                               ║
║  ├─ Signal Rate: 67.3 signals/min                                     ║
║  ├─ Next Job: EESystem Podcast (in 2d)                                ║
║  └─ System Health: 🟢 Excellent                                       ║
║                                                                        ║
║  [Signal Flow Visualization]                                          ║
║  [Radial Jobs View]                                                   ║
║  [Timeline Ribbons]                                                   ║
║                                                                        ║
║  📝 RECENT ACTIVITY                                                   ║
║  ├─ 2h ago      Correlation completed successfully                    ║
║  ├─ 5h ago      Pattern detection found 12 new patterns               ║
║  └─ 3d ago      EESystem sync: 25 episodes processed                  ║
╚══════════════════════════════════════════════════════════════════════╝
```

## 🔄 Data Flow Architecture

```mermaid
graph LR
    subgraph Input Streams
        M[MeetGeek]
        S[Screenpipe]
        F[Filesystem]
        G[GitHub]
        P[Podcast]
    end

    subgraph Fusion Core
        C[Correlation]
        D[Deduplication]
        PA[Patterns]
        V[Validation]
    end

    subgraph Outputs
        T[Timeline]
        R[Relationships]
        CP[Context]
    end

    M --> C
    S --> C
    F --> D
    G --> C
    P --> PA

    C --> T
    C --> R
    D --> CP
    PA --> CP
    V --> T
```

## 📝 Implementation Details

### Job Storage
- Jobs defined in `ScheduledJobsViewer`
- Results stored as JSON in logs directory
- Crontab integration for actual scheduling
- Lock files prevent concurrent execution

### Stream Health Calculation
- Real-time signal counting
- Error rate tracking
- Latency measurements
- Automatic degradation detection

### Visualization Engine
- Pure ASCII art (NO dashboards)
- Text-based box drawing characters
- Colored status indicators (emojis)
- Responsive layout calculations

## 🎮 Future Enhancements

### Planned Features
- [ ] Real-time signal flow animation
- [ ] Historical job performance graphs
- [ ] Predictive failure detection
- [ ] Stream dependency mapping
- [ ] Custom job scheduling UI
- [ ] Alert configuration
- [ ] Performance benchmarking
- [ ] Cross-stream bottleneck detection

### Integration Points
- Boris orchestration visibility
- Validation gate status
- Pattern detection progress
- Relationship graph updates
- Timeline event correlation

## 🚦 Success Metrics

✅ **All streams visible in one view**
✅ **Job status at a glance**
✅ **Signal flow visualization**
✅ **Time-aware scheduling**
✅ **NO dashboards - pure text**
✅ **Keyboard-driven interface**
✅ **Auto-refresh capability**
✅ **Manual job execution**

---

**The Scheduler Viewport is your window into the living, breathing operationTorque system - showing how signals flow, when jobs run, and where patterns emerge.**

*"See the streams, control the flow, understand the fusion"*