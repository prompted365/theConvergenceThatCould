# CLAUDE.md - GPU Adapter Development

**Location**: `src/gpu-adapter/`
**Stack**: TypeScript, Python 3.11, OpenCV, NumPy

## Structure
*   `client.ts`: TypeScript GPU adapter client.
*   `client.py`: Python GPU adapter client.
*   `api-server.ts`: Express REST API server.
*   `examples/`: Webhook and usage examples.
*   `integrations/`: Third-party integrations (GHL OAuth2).

## Development Patterns
*   **Image Processing**: Use OpenCV for edge detection and polygon analysis.
*   **Types**: Strong Python typing with MyPy.

## Commands
*   `pytest`: Run tests.
*   `ts-node src/gpu-adapter/api-server.ts`: Run the adapter locally.
