#!/usr/bin/env node
/**
 * Setup script for configuring MCP servers with Claude Code
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const MCP_CONFIG = path.join(ROOT, "mcp-servers.json");

console.log("⚡ Operation Torque - MCP Setup\n");

// Check if Claude Code is installed
try {
    execSync("claude --version", { stdio: "pipe" });
    console.log("✓ Claude Code detected");
} catch {
    console.error("✗ Claude Code not found. Install with:");
    console.error("  curl -fsSL https://claude.ai/install.sh | sh");
    process.exit(1);
}

// Read MCP config
let config;
try {
    config = JSON.parse(fs.readFileSync(MCP_CONFIG, "utf-8"));
    console.log(`✓ Loaded MCP configuration (${Object.keys(config.mcpServers).length} servers)\n`);
} catch (error) {
    console.error(`✗ Failed to load ${MCP_CONFIG}`);
    console.error(error.message);
    process.exit(1);
}

// Build TypeScript
console.log("📦 Building TypeScript...");
try {
    execSync("npm run build", { cwd: ROOT, stdio: "inherit" });
    console.log("✓ Build complete\n");
} catch (error) {
    console.error("✗ Build failed");
    process.exit(1);
}

// Configure each MCP server
console.log("🔧 Configuring MCP servers with Claude Code...\n");

for (const [name, server] of Object.entries(config.mcpServers)) {
    if (server.disabled) {
        console.log(`⊘ Skipping ${name} (disabled)`);
        continue;
    }

    // Check if command exists
    const command = server.command;
    const firstArg = server.args[0] || "";

    // For node commands, check if the script exists
    if (command === "node" && firstArg) {
        if (!fs.existsSync(firstArg)) {
            console.log(`⊘ Skipping ${name} (${firstArg} not found)`);
            continue;
        }
    }

    // Build the command for claude mcp add
    const envVars = Object.entries(server.env || {})
        .map(([key, value]) => {
            // Replace ${VAR} with actual env var if available
            const resolved = value.replace(/\$\{(\w+)\}/g, (_, varName) => {
                return process.env[varName] || value;
            });
            return `${key}=${resolved}`;
        })
        .join(" ");

    const fullCommand = `${envVars ? envVars + " " : ""}${command} ${server.args.join(" ")}`;

    console.log(`  Adding ${name}...`);
    console.log(`    Command: ${command}`);
    console.log(`    Args: ${server.args.join(" ")}`);

    try {
        // Remove if exists
        try {
            execSync(`claude mcp remove ${name}`, { stdio: "pipe" });
        } catch {
            // Doesn't exist, that's fine
        }

        // Add the server
        execSync(`claude mcp add ${name} ${fullCommand}`, {
            stdio: "pipe",
            env: { ...process.env, ...server.env },
        });

        console.log(`    ✓ Configured\n`);
    } catch (error) {
        console.log(`    ✗ Failed: ${error.message}\n`);
    }
}

console.log("\n🎯 Setup complete! Available commands:");
console.log("\n  npm run torque          - Launch Mission Control TUI");
console.log("  claude mcp list         - List configured MCP servers");
console.log("  claude \"your prompt\"    - Use Claude with MCP tools");
console.log("\n⚡ Operation Torque is ready for deployment!\n");
