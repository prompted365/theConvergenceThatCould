#!/bin/bash

# generate-llm-ingest-doc.sh
# Generates a comprehensive markdown document for LLM ingestion
# Includes filesystem visualization and all pertinent documentation

set -e

OUTPUT_FILE="OPERATIONTORQUE_LLM_INGEST.md"
TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

# Color output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}Generating LLM Ingest Document for operationTorque...${NC}"

# Initialize the output file
cat > "$OUTPUT_FILE" << 'EOF'
# operationTorque - Complete System Documentation

**Generated for LLM Ingestion**

EOF

echo "Timestamp: $TIMESTAMP" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo "---" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

# Add table of contents placeholder
cat >> "$OUTPUT_FILE" << 'EOF'
## Table of Contents

1. [Overview](#overview)
2. [Filesystem Structure](#filesystem-structure)
3. [Core Documentation](#core-documentation)
4. [Architecture](#architecture)
5. [Adapters & Integration](#adapters--integration)
6. [Guides & Deployment](#guides--deployment)
7. [Development Journals](#development-journals)
8. [API Reference](#api-reference)
9. [Source Code Structure](#source-code-structure)
10. [Configuration Files](#configuration-files)

---

EOF

echo -e "${GREEN}✓${NC} Added table of contents"

# Section 1: Overview
cat >> "$OUTPUT_FILE" << 'EOF'
## Overview

operationTorque is a production-grade intelligence and GPU orchestration platform that combines:
- Real-time signal processing with 90% automation
- Audit-first architecture with human-in-the-loop
- GPU-powered image enhancement ($0/month cost)
- Boris parallel orchestration (3-4.5x speedup)
- MeetGeek MCP integration
- Context-aware intelligence engine

**Key Metrics:**
- 90% automation, 10% human oversight
- $0.00/month GPU costs (vs $300+/month alternatives)
- 3-4.5x performance improvement with parallel execution
- 99%+ accuracy with selective human auditing

---

EOF

echo -e "${GREEN}✓${NC} Added overview"

# Section 2: Filesystem Structure
echo "" >> "$OUTPUT_FILE"
echo "## Filesystem Structure" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo '```' >> "$OUTPUT_FILE"

# Generate tree-like structure (filtering out noise)
echo "operationTorque/" >> "$OUTPUT_FILE"

# Core directories
for dir in src docs crates tools pipelines scripts cron autonomous-agent contexts; do
    if [ -d "$dir" ]; then
        echo "├── $dir/" >> "$OUTPUT_FILE"
        # Show subdirectories one level deep
        find "$dir" -maxdepth 1 -type d ! -name "$dir" ! -name "node_modules" ! -name ".git" ! -name "dist" ! -name "target" ! -name ".venv" 2>/dev/null | sed 's|^|│   ├── |' | sed 's|.*/||' | head -20 >> "$OUTPUT_FILE"
        # Show key files in each directory
        find "$dir" -maxdepth 1 -type f \( -name "*.md" -o -name "*.ts" -o -name "*.json" -o -name "*.sh" \) ! -name "package-lock.json" 2>/dev/null | sed 's|^|│   ├── |' | sed 's|.*/||' | head -10 >> "$OUTPUT_FILE"
    fi
done

# Key root files
echo "├── Core Documents" >> "$OUTPUT_FILE"
for file in README.md FEATURES.md GOVERNANCE.md CHANGELOG.md; do
    if [ -f "$file" ]; then
        echo "│   ├── $file" >> "$OUTPUT_FILE"
    fi
done

# Configuration files
echo "├── Configuration" >> "$OUTPUT_FILE"
for file in package.json tsconfig.json .env.example; do
    if [ -f "$file" ]; then
        echo "│   ├── $file" >> "$OUTPUT_FILE"
    fi
done

# Canon files
echo "└── Canon Governance" >> "$OUTPUT_FILE"
for file in canon_*.md CANON_INDEX.md; do
    if [ -f "$file" ]; then
        echo "    ├── $file" >> "$OUTPUT_FILE"
    fi
done

echo '```' >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

echo -e "${GREEN}✓${NC} Generated filesystem structure"

# Section 3: Core Documentation
cat >> "$OUTPUT_FILE" << 'EOF'

---

## Core Documentation

### Primary Documents

EOF

# Add main documentation files
for doc in README.md FEATURES.md GOVERNANCE.md; do
    if [ -f "$doc" ]; then
        echo -e "${BLUE}Processing${NC} $doc"
        echo "" >> "$OUTPUT_FILE"
        echo "### 📄 $doc" >> "$OUTPUT_FILE"
        echo "" >> "$OUTPUT_FILE"
        echo '```markdown' >> "$OUTPUT_FILE"
        cat "$doc" >> "$OUTPUT_FILE"
        echo "" >> "$OUTPUT_FILE"
        echo '```' >> "$OUTPUT_FILE"
        echo "" >> "$OUTPUT_FILE"
    fi
done

echo -e "${GREEN}✓${NC} Added core documentation"

# Section 4: Architecture
cat >> "$OUTPUT_FILE" << 'EOF'

---

## Architecture

### Architecture Documentation

EOF

# Add architecture docs
if [ -d "docs/architecture" ]; then
    for doc in docs/architecture/*.md; do
        if [ -f "$doc" ]; then
            filename=$(basename "$doc")
            echo -e "${BLUE}Processing${NC} architecture/$filename"
            echo "" >> "$OUTPUT_FILE"
            echo "#### 📐 $filename" >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
            echo '```markdown' >> "$OUTPUT_FILE"
            head -n 500 "$doc" >> "$OUTPUT_FILE"  # First 500 lines to keep size manageable
            echo "" >> "$OUTPUT_FILE"
            echo '```' >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
        fi
    done
fi

echo -e "${GREEN}✓${NC} Added architecture documentation"

# Section 5: Adapters & Integration
cat >> "$OUTPUT_FILE" << 'EOF'

---

## Adapters & Integration

### Adapter Documentation

EOF

if [ -d "docs/adapters" ]; then
    for doc in docs/adapters/*.md; do
        if [ -f "$doc" ]; then
            filename=$(basename "$doc")
            echo -e "${BLUE}Processing${NC} adapters/$filename"
            echo "" >> "$OUTPUT_FILE"
            echo "#### 🔌 $filename" >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
            echo '```markdown' >> "$OUTPUT_FILE"
            head -n 500 "$doc" >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
            echo '```' >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
        fi
    done
fi

echo -e "${GREEN}✓${NC} Added adapter documentation"

# Section 6: Guides & Deployment
cat >> "$OUTPUT_FILE" << 'EOF'

---

## Guides & Deployment

### Setup and Deployment Guides

EOF

if [ -d "docs/guides" ]; then
    # Priority guides first
    for doc in docs/guides/SETUP.md docs/guides/PRODUCTION_DEPLOYMENT.md docs/guides/SUNLINK_DEPLOYMENT_GUIDE.md; do
        if [ -f "$doc" ]; then
            filename=$(basename "$doc")
            echo -e "${BLUE}Processing${NC} guides/$filename"
            echo "" >> "$OUTPUT_FILE"
            echo "#### 📘 $filename" >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
            echo '```markdown' >> "$OUTPUT_FILE"
            head -n 300 "$doc" >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
            echo '```' >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
        fi
    done
    
    # Other guides (abbreviated)
    for doc in docs/guides/*.md; do
        filename=$(basename "$doc")
        if [ -f "$doc" ] && [ "$filename" != "SETUP.md" ] && [ "$filename" != "PRODUCTION_DEPLOYMENT.md" ] && [ "$filename" != "SUNLINK_DEPLOYMENT_GUIDE.md" ]; then
            echo -e "${BLUE}Processing${NC} guides/$filename (summary)"
            echo "" >> "$OUTPUT_FILE"
            echo "#### 📘 $filename (Summary)" >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
            echo '```markdown' >> "$OUTPUT_FILE"
            head -n 100 "$doc" >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
            echo "[... truncated for brevity, see full file at docs/guides/$filename]" >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
            echo '```' >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
        fi
    done
fi

echo -e "${GREEN}✓${NC} Added guides and deployment docs"

# Section 7: Development Journals
cat >> "$OUTPUT_FILE" << 'EOF'

---

## Development Journals

### Implementation Status

EOF

if [ -d "docs/dev_journals" ]; then
    for doc in docs/dev_journals/*.md; do
        if [ -f "$doc" ]; then
            filename=$(basename "$doc")
            echo -e "${BLUE}Processing${NC} dev_journals/$filename (summary)"
            echo "" >> "$OUTPUT_FILE"
            echo "#### 📔 $filename" >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
            echo '```markdown' >> "$OUTPUT_FILE"
            head -n 150 "$doc" >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
            echo "[... see full implementation details in docs/dev_journals/$filename]" >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
            echo '```' >> "$OUTPUT_FILE"
            echo "" >> "$OUTPUT_FILE"
        fi
    done
fi

echo -e "${GREEN}✓${NC} Added development journals"

# Section 8: Source Code Structure
cat >> "$OUTPUT_FILE" << 'EOF'

---

## Source Code Structure

### Key Source Files and Components

EOF

echo "" >> "$OUTPUT_FILE"
echo "#### TypeScript/JavaScript Components" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

# List key source files with brief descriptions
if [ -d "src" ]; then
    echo '```' >> "$OUTPUT_FILE"
    echo "src/" >> "$OUTPUT_FILE"
    
    # Registry
    if [ -d "src/registry" ]; then
        echo "├── registry/              # Boris orchestration & pipeline execution" >> "$OUTPUT_FILE"
        ls src/registry/*.ts 2>/dev/null | sed 's|^|│   ├── |' | sed 's|.*/||' >> "$OUTPUT_FILE"
    fi
    
    # Sunlink Adapter
    if [ -d "src/sunlink-adapter" ]; then
        echo "├── sunlink-adapter/       # GPU image enhancement API" >> "$OUTPUT_FILE"
        ls src/sunlink-adapter/*.ts src/sunlink-adapter/*.py 2>/dev/null | sed 's|^|│   ├── |' | sed 's|.*/||' >> "$OUTPUT_FILE"
    fi
    
    # Webhook
    if [ -d "src/webhook" ]; then
        echo "├── webhook/               # Real-time intelligence & audit system" >> "$OUTPUT_FILE"
        ls src/webhook/*.ts 2>/dev/null | sed 's|^|│   ├── |' | sed 's|.*/||' >> "$OUTPUT_FILE"
    fi
    
    # Tools
    if [ -d "src/tools" ]; then
        echo "├── tools/                 # MCP tools" >> "$OUTPUT_FILE"
        ls src/tools/*.ts 2>/dev/null | sed 's|^|│   ├── |' | sed 's|.*/||' >> "$OUTPUT_FILE"
    fi
    
    # Torque UI
    if [ -d "src/torque-ui" ]; then
        echo "└── torque-ui/             # Command palette interface" >> "$OUTPUT_FILE"
        ls src/torque-ui/*.ts 2>/dev/null | sed 's|^|    ├── |' | sed 's|.*/||' >> "$OUTPUT_FILE"
    fi
    
    echo '```' >> "$OUTPUT_FILE"
fi

echo "" >> "$OUTPUT_FILE"
echo "#### Rust Components" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

if [ -d "crates/homeskillet_boris" ]; then
    echo '```' >> "$OUTPUT_FILE"
    echo "crates/homeskillet_boris/  # Boris WASM orchestration" >> "$OUTPUT_FILE"
    find crates/homeskillet_boris/src -name "*.rs" 2>/dev/null | sed 's|^|├── |' | sed 's|.*/||' >> "$OUTPUT_FILE"
    echo '```' >> "$OUTPUT_FILE"
fi

echo "" >> "$OUTPUT_FILE"

echo -e "${GREEN}✓${NC} Added source code structure"

# Section 9: Configuration Files
cat >> "$OUTPUT_FILE" << 'EOF'

---

## Configuration Files

### package.json

EOF

if [ -f "package.json" ]; then
    echo '```json' >> "$OUTPUT_FILE"
    cat package.json >> "$OUTPUT_FILE"
    echo '```' >> "$OUTPUT_FILE"
fi

echo "" >> "$OUTPUT_FILE"
echo "### tsconfig.json" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

if [ -f "tsconfig.json" ]; then
    echo '```json' >> "$OUTPUT_FILE"
    cat tsconfig.json >> "$OUTPUT_FILE"
    echo '```' >> "$OUTPUT_FILE"
fi

echo "" >> "$OUTPUT_FILE"
echo "### Environment Variables (.env.example)" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

if [ -f ".env.example" ]; then
    echo '```bash' >> "$OUTPUT_FILE"
    cat .env.example >> "$OUTPUT_FILE"
    echo '```' >> "$OUTPUT_FILE"
fi

echo -e "${GREEN}✓${NC} Added configuration files"

# Section 10: Documentation Index
cat >> "$OUTPUT_FILE" << 'EOF'

---

## Documentation Index

### Complete Documentation Map

EOF

if [ -f "docs/DOCS_INDEX.md" ]; then
    echo '```markdown' >> "$OUTPUT_FILE"
    cat docs/DOCS_INDEX.md >> "$OUTPUT_FILE"
    echo '```' >> "$OUTPUT_FILE"
fi

echo -e "${GREEN}✓${NC} Added documentation index"

# Add footer with metadata
cat >> "$OUTPUT_FILE" << EOF

---

## Document Metadata

- **Generated**: $TIMESTAMP
- **Repository**: operationTorque
- **Purpose**: LLM Ingestion & Context Understanding
- **Format**: Markdown with inline code blocks
- **Sections**: 10 major sections covering architecture, adapters, guides, and implementation

### Usage Notes for LLMs

This document provides complete context about operationTorque including:
1. Full filesystem structure and organization
2. All major documentation files (features, governance, architecture)
3. Adapter implementations (Sunlink GPU, Webhook Intelligence)
4. Deployment and setup guides
5. Development history and implementation journals
6. Source code structure and key components
7. Configuration and environment setup

**Key Concepts to Understand:**
- **Boris Orchestration**: Parallel pipeline execution with 3-4.5x speedup
- **Audit-First Architecture**: 90% automation with 10% human oversight
- **Confidence Gates**: Historical accuracy-based routing
- **Theory of Mind**: Actor behavior modeling and reliability scoring
- **Mission Alignment**: Fixed reference points (4-year mission) for all evaluations
- **Covenant-First Execution**: All operations start with explicit agreements
- **Boundary-Based Security**: within/without/around/through access controls

**Adapters:**
- **Sunlink**: GPU image enhancement ($0/month via HuggingFace Spaces)
- **Webhook**: Real-time MeetGeek intelligence with meta-learning

**Operational Modes:**
- **Constructor**: Building and compilation (parallel)
- **Infrastructure**: Real-time processing
- **Governor**: Monitoring and compliance
- **Hybrid**: Multiple modes simultaneously

---

**End of Document**
EOF

# Calculate file size
FILE_SIZE=$(wc -c < "$OUTPUT_FILE" | awk '{print $1}')
FILE_SIZE_MB=$(echo "scale=2; $FILE_SIZE / 1048576" | bc)

echo ""
echo -e "${GREEN}✓ Successfully generated LLM ingest document${NC}"
echo -e "${BLUE}Output file:${NC} $OUTPUT_FILE"
echo -e "${BLUE}File size:${NC} $FILE_SIZE_MB MB"
echo -e "${BLUE}Timestamp:${NC} $TIMESTAMP"
echo ""
echo "This document can now be used for:"
echo "  - LLM context ingestion"
echo "  - AI agent onboarding"
echo "  - Documentation review"
echo "  - System understanding"
echo ""
echo "To view: cat $OUTPUT_FILE"
echo "To search: grep -n 'keyword' $OUTPUT_FILE"
