> **DEPRECATED**: One-time notes from Jan 9. Archived 2026-02-14.

# Dependencies Update Required

To use the multi-stream correlation engine, you need to add the following dependency to your `package.json`:

## Required Dependency

```json
{
  "dependencies": {
    "@octokit/rest": "^20.0.0"
  }
}
```

## Installation

Run the following command:

```bash
npm install @octokit/rest
```

## Existing Dependencies (Already Present)

The following dependencies are already in your package.json and are used by the correlation engine:

- `axios` - Used by MeetGeek adapter
- `express` - Web server (if needed for webhooks)
- `dotenv` - Environment variables

## Optional Dependencies

For enhanced functionality, you may want to add:

```json
{
  "dependencies": {
    "chokidar": "^3.5.3"  // Better file watching (alternative to fs.watch)
  }
}
```

## Environment Variables

Add these to your `.env` file:

```bash
# GitHub Integration (Required for GitHub adapter)
GITHUB_TOKEN=your_github_personal_access_token

# MeetGeek (Already configured)
MEETGEEK_API_TOKEN=your_meetgeek_token
MEETGEEK_BASE_URL=https://api.meetgeek.com

# Optional: Screenpipe
SCREENPIPE_DATA_PATH=/path/to/screenpipe/data

# Optional: Custom filesystem paths
FILESYSTEM_WATCH_PATHS=/path1,/path2
```

## GitHub Token Setup

To get a GitHub personal access token:

1. Go to GitHub Settings → Developer settings → Personal access tokens
2. Click "Generate new token (classic)"
3. Select scopes:
   - `repo` (Full control of private repositories)
   - `read:org` (Read org and team membership)
4. Generate and copy the token
5. Add to `.env` file as `GITHUB_TOKEN`

## Verification

After installing dependencies, verify the installation:

```bash
npm list @octokit/rest
```

Should output:

```
mcp-meetgeek@0.1.0 /path/to/operationTorque
└── @octokit/rest@20.0.0
```

## TypeScript Types

The `@octokit/rest` package includes TypeScript definitions, so no additional `@types` package is needed.

## Compatibility

The correlation engine is compatible with:

- Node.js 18+
- TypeScript 5+
- ES Modules (type: "module" in package.json)

All dependencies use ESM imports (`.js` extensions) as per your existing codebase conventions.
