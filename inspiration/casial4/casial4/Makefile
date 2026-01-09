.PHONY: help install dev test build clean docker-up docker-down lint format setup

# Default target
help:
	@echo "Available commands:"
	@echo "  make setup        - Full project setup (install, docker, models)"
	@echo "  make install      - Install npm dependencies"
	@echo "  make dev          - Run development server"
	@echo "  make test         - Run tests"
	@echo "  make build        - Build TypeScript"
	@echo "  make docker-up    - Start Docker services"
	@echo "  make docker-down  - Stop Docker services"
	@echo "  make lint         - Run ESLint"
	@echo "  make format       - Format code with Prettier"
	@echo "  make clean        - Clean build artifacts"

# Full setup
setup: install docker-up
	@echo "Checking Ollama models..."
	@command -v ollama >/dev/null 2>&1 || { echo "Ollama not installed. Please install from https://ollama.ai"; exit 1; }
	@echo "Pulling Qwen3 models (this may take a while)..."
	@ollama pull qwen3:30b-a3b || echo "Warning: Failed to pull qwen3:30b-a3b"
	@ollama pull qwen3-embedding:8b || echo "Warning: Failed to pull qwen3-embedding:8b"
	@echo "Setup complete! Run 'make dev' to start the server."

# Install dependencies
install:
	npm install

# Development server
dev:
	npm run dev

# Run tests
test:
	npm test

test-watch:
	npm run test:watch

test-coverage:
	npm run test:coverage

# Build
build:
	npm run build

# Docker commands
docker-up:
	docker-compose up -d
	@echo "Waiting for services to start..."
	@sleep 5
	@docker-compose ps

docker-down:
	docker-compose down

docker-logs:
	docker-compose logs -f

# Code quality
lint:
	npm run lint

format:
	npm run format

# Clean
clean:
	rm -rf dist coverage node_modules
	docker-compose down -v

# Development workflow
check: lint test
	@echo "All checks passed!"

# Production build
production: clean install test build
	@echo "Production build complete!"