#!/bin/bash

# Launch script for Qwen3 RAG Orchestrator MCP Server

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}Starting Qwen3 RAG Orchestrator MCP Server...${NC}"

# Check if .env file exists
if [ ! -f .env ]; then
    echo -e "${YELLOW}Warning: .env file not found. Creating from .env.example...${NC}"
    cp .env.example .env
    echo -e "${RED}Please edit .env file with your configuration before proceeding.${NC}"
    exit 1
fi

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${RED}Error: Docker is not running. Please start Docker first.${NC}"
    exit 1
fi

# Check if dependencies are installed
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Installing dependencies...${NC}"
    npm install
fi

# Start infrastructure
echo -e "${GREEN}Starting infrastructure services...${NC}"
docker-compose up -d

# Wait for services to be ready
echo -e "${YELLOW}Waiting for services to start...${NC}"
sleep 5

# Check if Qdrant is healthy
if ! curl -f http://localhost:6333/health > /dev/null 2>&1; then
    echo -e "${RED}Error: Qdrant is not responding. Check docker-compose logs.${NC}"
    docker-compose logs qdrant
    exit 1
fi

# Check if Redis is healthy
if ! docker exec qwen3-redis redis-cli ping > /dev/null 2>&1; then
    echo -e "${RED}Error: Redis is not responding. Check docker-compose logs.${NC}"
    docker-compose logs redis
    exit 1
fi

echo -e "${GREEN}Infrastructure is ready!${NC}"

# Build TypeScript if needed
if [ ! -d "dist" ] || [ "src" -nt "dist" ]; then
    echo -e "${YELLOW}Building TypeScript...${NC}"
    npm run build
fi

# Check Ollama models
echo -e "${YELLOW}Checking Ollama models...${NC}"
if ! command -v ollama &> /dev/null; then
    echo -e "${RED}Warning: Ollama is not installed. Please install from https://ollama.ai${NC}"
    echo -e "${RED}The server will fail when trying to generate embeddings.${NC}"
else
    # Check if models are available
    if ! ollama list | grep -q "qwen3:30b-a3b"; then
        echo -e "${YELLOW}Qwen3-30B model not found. Pulling...${NC}"
        ollama pull qwen3:30b-a3b
    fi
    
    if ! ollama list | grep -q "qwen3-embedding:8b"; then
        echo -e "${YELLOW}Qwen3-Embedding model not found. Pulling...${NC}"
        ollama pull qwen3-embedding:8b
    fi
fi

# Start the server
echo -e "${GREEN}Starting MCP server...${NC}"
echo -e "${YELLOW}Server will be available for MCP clients to connect via stdio${NC}"

# Use npm start in production, npm run dev for development
if [ "$NODE_ENV" = "production" ]; then
    npm start
else
    npm run dev
fi