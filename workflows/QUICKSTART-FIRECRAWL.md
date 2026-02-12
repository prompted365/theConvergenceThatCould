# Firecrawl EE Show Scraper - Quick Start

## TL;DR

```bash
# 1. Set API key
export FIRECRAWL_API_KEY='your-api-key-here'

# 2. Run
cd ~/operationTorque/workflows
./run-firecrawl-ee-show.sh
```

## What It Does

Extracts comprehensive web presence data for Everything's Energy Show:
- ✅ All 20 episodes with guest profiles
- ✅ Social media presence for host & guests  
- ✅ SEO technical analysis
- ✅ Mission/purpose evaluation
- ✅ Platform distribution mapping

## Common Commands

```bash
# Standard run
./run-firecrawl-ee-show.sh

# Use different model
./run-firecrawl-ee-show.sh --model claude-3-sonnet

# Custom output location
./run-firecrawl-ee-show.sh --output /tmp/results

# JSON only (no report)
./run-firecrawl-ee-show.sh --no-report

# Quick re-run (skip setup)
./run-firecrawl-ee-show.sh --skip-setup
```

## Output Files

Results saved to `data/firecrawl-results/`:
- `ee_show_extraction_TIMESTAMP.json` - Complete structured data
- `ee_show_report_TIMESTAMP.txt` - Human-readable summary

## Get API Key

Sign up at: https://www.firecrawl.dev/

## Troubleshooting

**No API key error?**
```bash
echo "FIRECRAWL_API_KEY=your-key" >> .env
```

**Python not found?**
```bash
brew install python3  # macOS
```

**Dependencies issue?**
```bash
pip install -r workflows/requirements-firecrawl.txt
```

## Next Steps

1. Review generated reports
2. Import JSON into Astra DB
3. Use for content generation
4. Schedule periodic runs

---

📖 Full docs: `workflows/README-FIRECRAWL.md`
