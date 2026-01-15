# LLM Ingest Documentation Generator

This script generates a comprehensive markdown document that combines filesystem structure with all pertinent documentation, optimized for LLM ingestion.

## Usage

### Quick Start

```bash
# From operationTorque root directory
./scripts/generate-llm-ingest-doc.sh
```

### Output

The script generates `OPERATIONTORQUE_LLM_INGEST.md` in the project root with:

1. **Complete Filesystem Structure** - Visual tree of directories and key files
2. **Core Documentation** - README, FEATURES, GOVERNANCE (full text)
3. **Architecture Docs** - All architecture documents (500 lines each)
4. **Adapters** - Sunlink and Webhook documentation (500 lines each)
5. **Guides** - Setup, deployment, and operational guides
6. **Development Journals** - Implementation history (150 lines each)
7. **Source Code Structure** - Overview of TypeScript and Rust components
8. **Configuration Files** - package.json, tsconfig.json, .env.example
9. **Documentation Index** - Complete DOCS_INDEX.md

### What Gets Included

#### Full Text (Complete)
- README.md
- FEATURES.md
- GOVERNANCE.md
- package.json
- tsconfig.json
- .env.example
- docs/DOCS_INDEX.md

#### Partial Text (First 500 lines)
- All architecture documents
- All adapter documents

#### Partial Text (First 300 lines)
- Priority guides (SETUP, PRODUCTION_DEPLOYMENT, SUNLINK_DEPLOYMENT_GUIDE)

#### Partial Text (First 150 lines)
- Development journals

#### Partial Text (First 100 lines)
- Other guides

### Why Truncate?

The script intelligently truncates longer documents to:
- Keep the final file size manageable (typically 5-10MB)
- Focus on essential information for LLM context
- Maintain readability while providing comprehensive coverage
- Reference full file paths for complete details

### Output Format

```markdown
# operationTorque - Complete System Documentation

**Generated for LLM Ingestion**

Timestamp: 2026-01-13T02:00:00Z

---

## Table of Contents
[10 sections with links]

---

## Section 1: Overview
[Executive summary with key metrics]

## Section 2: Filesystem Structure
```
operationTorque/
├── src/
│   ├── registry/
│   ├── sunlink-adapter/
│   ├── webhook/
│   └── ...
[etc]
```

## Section 3-10: [All documentation inline]

---

## Document Metadata
[Usage notes, key concepts, adapters, operational modes]
```

### Use Cases

1. **LLM Context Ingestion**
   - Load entire codebase context into Claude, GPT-4, etc.
   - Provide comprehensive system understanding
   - Enable accurate code generation and analysis

2. **AI Agent Onboarding**
   - Rapid onboarding of new autonomous agents
   - Complete system context in single document
   - No need to read multiple files

3. **Documentation Review**
   - Single file for complete documentation audit
   - Easy search and navigation
   - Comprehensive coverage check

4. **System Understanding**
   - New team members get complete picture
   - Consultants can quickly understand architecture
   - Stakeholders can review capabilities

### Features

- ✅ **Colored Output** - Visual feedback during generation
- ✅ **Progress Tracking** - See which files are being processed
- ✅ **File Size Reporting** - Know the final document size
- ✅ **Smart Truncation** - Balance completeness with size
- ✅ **Structured Sections** - Clear organization for LLMs
- ✅ **Inline Code Blocks** - Proper markdown formatting
- ✅ **Metadata Footer** - Key concepts and usage notes

### Searching the Output

```bash
# Find specific concepts
grep -n "Boris Orchestration" OPERATIONTORQUE_LLM_INGEST.md

# Find specific files
grep -n "SUNLINK_ADAPTER" OPERATIONTORQUE_LLM_INGEST.md

# Count total lines
wc -l OPERATIONTORQUE_LLM_INGEST.md

# View specific section
sed -n '/## Architecture/,/## Adapters/p' OPERATIONTORQUE_LLM_INGEST.md
```

### Regenerating

Run the script anytime documentation changes:

```bash
./scripts/generate-llm-ingest-doc.sh
```

The timestamp in the output file shows when it was last generated.

### Customization

To include more/less content, edit these variables in the script:

```bash
# Line limits for different document types
ARCHITECTURE_LINES=500     # Architecture docs
ADAPTER_LINES=500          # Adapter docs
PRIORITY_GUIDE_LINES=300   # Setup, deployment guides
DEV_JOURNAL_LINES=150      # Development journals
OTHER_GUIDE_LINES=100      # Other guides
```

To exclude certain directories:

```bash
# In the directory loop, add to exclusion list
for dir in src docs crates tools; do  # Remove directories you don't want
    ...
done
```

### Output Size

Typical output file size: **5-10 MB**

This size is optimal for:
- ✅ Most LLM context windows (Claude: 200k tokens ≈ 800KB-1MB of text)
- ✅ Fast loading and processing
- ✅ Searchability and navigation
- ✅ Version control (if needed)

### Performance

Generation time: **5-15 seconds** depending on documentation size

### Requirements

- Bash shell (included in macOS/Linux)
- Standard Unix utilities (find, sed, grep, wc)
- `bc` for file size calculation

### Troubleshooting

**Issue**: Script fails with "Permission denied"
```bash
chmod +x scripts/generate-llm-ingest-doc.sh
```

**Issue**: Output file is empty
```bash
# Run from project root, not scripts directory
cd /path/to/operationTorque
./scripts/generate-llm-ingest-doc.sh
```

**Issue**: Missing documents in output
```bash
# Check that files exist in expected locations
ls docs/architecture/
ls docs/adapters/
```

---

## Example Output Structure

```markdown
# operationTorque - Complete System Documentation

Timestamp: 2026-01-13T02:00:00Z

---

## Table of Contents
1. Overview
2. Filesystem Structure
3. Core Documentation
   - README.md (full)
   - FEATURES.md (full)
   - GOVERNANCE.md (full)
4. Architecture
   - ARCHITECTURE_DIAGRAM.md (500 lines)
   - TORQUE_SYSTEM.md (500 lines)
   - HOMESKILLET_BORIS_V1_ARCHITECTURE.md (500 lines)
   - [etc]
5. Adapters & Integration
   - SUNLINK_ADAPTER.md (500 lines)
   - WEBHOOK_INTELLIGENCE.md (500 lines)
6. Guides & Deployment
   - SETUP.md (300 lines)
   - PRODUCTION_DEPLOYMENT.md (300 lines)
   - [etc]
7. Development Journals
   - BORIS_IMPLEMENTATION_COMPLETE.md (150 lines)
   - [etc]
8. Source Code Structure
   - TypeScript/JavaScript components
   - Rust components
9. Configuration Files
   - package.json (full)
   - tsconfig.json (full)
   - .env.example (full)
10. Documentation Index
    - DOCS_INDEX.md (full)

---

[All content inline as markdown code blocks]

---

## Document Metadata
- Generated: [timestamp]
- Repository: operationTorque
- Purpose: LLM Ingestion & Context Understanding
- Key Concepts: [comprehensive list]
```

---

**Last Updated**: 2026-01-13  
**Maintainer**: operationTorque team
