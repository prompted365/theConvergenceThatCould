# Firecrawl EE Show Web Presence Mapper

Comprehensive web scraping and analysis workflow for Michael Scalar's "Everything's Energy Show" podcast.

## Overview

This workflow uses [Firecrawl](https://www.firecrawl.dev/) to extract and analyze the complete web presence of the Everything's Energy Show, including:

- **Episode Mapping**: All 20 episodes with titles, summaries, topics, and keywords
- **Guest Profiling**: Social media profiles, websites, and appearances across platforms
- **SEO Analysis**: Technical SEO audit with actionable recommendations
- **Telos Analysis**: Core mission and purpose evaluation
- **Platform Discovery**: Podcast hosting and distribution channels
- **Cross-Site Analysis**: Relationship mapping with eesystem.com

## Files

```
workflows/
├── firecrawl-ee-show-scraper.py     # Main Python workflow script
├── run-firecrawl-ee-show.sh         # Shell wrapper for easy execution
├── requirements-firecrawl.txt        # Python dependencies
└── README-FIRECRAWL.md              # This file
```

## Prerequisites

- **Python 3.8+**: Required for running the script
- **Firecrawl API Key**: Sign up at [firecrawl.dev](https://www.firecrawl.dev/)

## Quick Start

### 1. Set Your API Key

```bash
# Option A: Environment variable
export FIRECRAWL_API_KEY='your-api-key-here'

# Option B: Add to .env file in project root
echo "FIRECRAWL_API_KEY=your-api-key-here" >> .env
```

### 2. Run the Workflow

```bash
# Simple execution (recommended)
cd /Users/breydentaylor/operationTorque/workflows
chmod +x run-firecrawl-ee-show.sh
./run-firecrawl-ee-show.sh
```

The wrapper script will:
- ✅ Check Python installation
- ✅ Create/activate virtual environment
- ✅ Install dependencies
- ✅ Verify API key
- ✅ Execute the extraction
- ✅ Generate reports

## Usage Options

### Shell Wrapper (Recommended)

```bash
# Default execution
./run-firecrawl-ee-show.sh

# Use a different model
./run-firecrawl-ee-show.sh --model claude-3-sonnet

# Custom output directory
./run-firecrawl-ee-show.sh --output /tmp/results

# Skip human-readable report
./run-firecrawl-ee-show.sh --no-report

# Skip environment setup (if already configured)
./run-firecrawl-ee-show.sh --skip-setup

# View help
./run-firecrawl-ee-show.sh --help
```

### Direct Python Execution

```bash
# Install dependencies first
pip install -r requirements-firecrawl.txt

# Run the script
python3 firecrawl-ee-show-scraper.py --model spark-1-mini --output-dir data/firecrawl-results

# View options
python3 firecrawl-ee-show-scraper.py --help
```

## Output

The workflow generates two types of output:

### 1. JSON Data File
**Location**: `data/firecrawl-results/ee_show_extraction_YYYYMMDD_HHMMSS.json`

Structured JSON containing:
- Host information with social media profiles
- Complete episode list with guest profiles
- SEO analysis metrics and recommendations
- Telos analysis with mission clarity evaluation
- Podcast platform distribution
- EESystem connection analysis

### 2. Human-Readable Report
**Location**: `data/firecrawl-results/ee_show_report_YYYYMMDD_HHMMSS.txt`

Formatted text report with:
- Executive summary
- Episode listings with guest information
- SEO recommendations
- Mission clarity assessment
- Platform overview

## Extraction Schema

The workflow uses comprehensive Pydantic models:

```python
ExtractSchema
├── host_information: HostInformation
├── episodes: List[Episode]
│   └── guest: GuestProfile (with social media & other appearances)
├── seo_analysis: SEOAnalysis
├── telos_analysis: TelosAnalysis
├── podcast_hosting_platforms: List[PodcastPlatform]
└── eesystem_connection: Dict
```

## Advanced Configuration

### Custom Models

Firecrawl supports various models. Examples:

```bash
# Use GPT-4 for higher accuracy
./run-firecrawl-ee-show.sh --model gpt-4

# Use Claude for nuanced analysis
./run-firecrawl-ee-show.sh --model claude-3-sonnet

# Use fast model for testing
./run-firecrawl-ee-show.sh --model spark-1-mini
```

### Environment Variables

```bash
# API Configuration
FIRECRAWL_API_KEY=your-api-key

# Optional: Custom timeout
FIRECRAWL_TIMEOUT=300

# Optional: Debug mode
DEBUG=1
```

### Integration with Other Tools

The JSON output can be piped to other tools:

```bash
# Pretty-print with jq
cat data/firecrawl-results/ee_show_extraction_*.json | jq '.episodes[] | {title, guest: .guest.name}'

# Convert to CSV for analysis
python3 -c "
import json
import csv
with open('data/firecrawl-results/ee_show_extraction_*.json') as f:
    data = json.load(f)
    # Custom processing...
"
```

## Troubleshooting

### API Key Issues

```bash
# Verify key is set
echo $FIRECRAWL_API_KEY

# Test key with simple curl
curl -X POST https://api.firecrawl.dev/v1/scrape \
  -H "Authorization: Bearer $FIRECRAWL_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://ee.show"}'
```

### Python Version

```bash
# Check version
python3 --version  # Should be 3.8+

# If multiple versions installed
python3.11 firecrawl-ee-show-scraper.py
```

### Virtual Environment

```bash
# Manually create if needed
python3 -m venv .venv-firecrawl
source .venv-firecrawl/bin/activate
pip install -r requirements-firecrawl.txt
```

### Rate Limiting

If you hit rate limits:
- Wait a few minutes before retrying
- Check your Firecrawl account usage
- Consider upgrading your plan

## Example Output

```
🚀 Starting Firecrawl extraction with model: spark-1-mini
📍 Target URLs: https://ee.show/, https://www.eesystem.com/
⏳ This may take several minutes...

✅ Extraction completed successfully!
💾 Results saved to: data/firecrawl-results/ee_show_extraction_20260128_155000.json
📄 Report saved to: data/firecrawl-results/ee_show_report_20260128_155000.txt

================================================================================
EVERYTHING'S ENERGY SHOW - WEB PRESENCE ANALYSIS REPORT
================================================================================

HOST INFORMATION
--------------------------------------------------------------------------------
Name: Michael Scalar
Title: Host & Creator
Social Media: 5 platforms found

EPISODES
--------------------------------------------------------------------------------
Total Episodes Found: 20

Episode 1: Introduction to Energy Systems
  Guest: Dr. Sandra Rose Michael
  Guest Social Media: ['linkedin', 'twitter', 'website']
  Topics: EESystem, Scalar Technology, Energy Healing

[... more episodes ...]

🎉 Workflow completed successfully!
📊 Episodes extracted: 20
👥 Guests profiled: 18
```

## Integration with Operation Torque

This workflow is part of the Operation Torque ecosystem. Results can be:

- **Ingested** into the content curation system
- **Analyzed** by AI research agents
- **Used** for automated publication planning
- **Referenced** in the EESystem knowledge base

## Next Steps

After running this workflow, you can:

1. **Analyze Results**: Review JSON and report files
2. **Import to Database**: Load into Astra DB for retrieval
3. **Generate Content**: Use extracted data for content creation
4. **Track Changes**: Re-run periodically to track updates
5. **Extend**: Modify schema to capture additional data

## Support

For issues:
- Firecrawl API: https://docs.firecrawl.dev/
- Python Script: Check logs in `data/firecrawl-results/`
- Workflow Integration: See main Operation Torque docs

## License

Part of Operation Torque project.
