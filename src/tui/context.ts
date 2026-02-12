/**
 * Context Panel
 * Displays current environment, directory, and git state
 */

import blessed from "blessed";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

interface ContextInfo {
    pwd: string;
    gitBranch: string;
    gitStatus: string;
    nodeVersion: string;
    shell: string;
    mcpCount: number;
    timestamp: string;
}

export class ContextPanel {
    private box: blessed.Widgets.BoxElement;
    private text: blessed.Widgets.BoxElement;
    private context: ContextInfo | null = null;

    constructor(screen: blessed.Widgets.Screen) {
        this.box = blessed.box({
            parent: screen,
            top: 0,
            left: "33%",
            width: "34%",
            height: "90%",
            border: {
                type: "line",
            },
            style: {
                border: {
                    fg: "yellow",
                },
                focus: {
                    border: {
                        fg: "cyan",
                    },
                },
            },
            label: " 🎯 Context ",
            tags: true,
        });

        this.text = blessed.box({
            parent: this.box,
            top: 0,
            left: 0,
            width: "100%-2",
            height: "100%-2",
            scrollable: true,
            keys: true,
            vi: true,
            mouse: true,
            alwaysScroll: true,
            scrollbar: {
                ch: "█",
                style: {
                    fg: "yellow",
                },
            },
            tags: true,
            focusable: true,
            input: true,
        });
    }

    public async load() {
        this.context = await this.fetchContext();
        this.render();
    }

    public async refresh() {
        await this.load();
    }

    private async fetchContext(): Promise<ContextInfo> {
        try {
            const [gitBranch, gitStatus, nodeVersion, mcpCount] = await Promise.all([
                this.getGitBranch(),
                this.getGitStatus(),
                this.getNodeVersion(),
                this.getMcpCount(),
            ]);

            return {
                pwd: process.cwd(),
                gitBranch,
                gitStatus,
                nodeVersion,
                shell: process.env.SHELL || "unknown",
                mcpCount,
                timestamp: new Date().toISOString(),
            };
        } catch (error) {
            return {
                pwd: process.cwd(),
                gitBranch: "error",
                gitStatus: "error",
                nodeVersion: process.version,
                shell: process.env.SHELL || "unknown",
                mcpCount: 0,
                timestamp: new Date().toISOString(),
            };
        }
    }

    private async getGitBranch(): Promise<string> {
        try {
            const { stdout } = await execAsync("git branch --show-current");
            return stdout.trim();
        } catch {
            return "not a git repo";
        }
    }

    private async getGitStatus(): Promise<string> {
        try {
            const { stdout } = await execAsync("git status --short");
            const lines = stdout.trim().split("\n").filter((l) => l);
            return lines.length > 0 ? `${lines.length} changes` : "clean";
        } catch {
            return "unknown";
        }
    }

    private async getNodeVersion(): Promise<string> {
        return process.version;
    }

    private async getMcpCount(): Promise<number> {
        try {
            const { stdout } = await execAsync("claude mcp list 2>&1");
            // Parse the output to count servers
            const lines = stdout.split("\n").filter((l) => l.trim() && !l.includes("No MCP"));
            return Math.max(0, lines.length - 1); // Subtract header
        } catch {
            return 0;
        }
    }

    private render() {
        if (!this.context) {
            this.text.setContent("{red-fg}Loading context...{/red-fg}");
            return;
        }

        const content = [
            "{bold}{cyan-fg}Environment{/cyan-fg}{/bold}",
            `  {dim}Directory:{/dim} ${this.context.pwd}`,
            `  {dim}Shell:{/dim}     ${this.context.shell}`,
            `  {dim}Node:{/dim}      ${this.context.nodeVersion}`,
            "",
            "{bold}{cyan-fg}Git Status{/cyan-fg}{/bold}",
            `  {dim}Branch:{/dim}    ${this.context.gitBranch}`,
            `  {dim}Status:{/dim}    ${this.context.gitStatus}`,
            "",
            "{bold}{cyan-fg}MCP Status{/cyan-fg}{/bold}",
            `  {dim}Configured:{/dim} ${this.context.mcpCount} servers`,
            "",
            "{bold}{cyan-fg}System{/cyan-fg}{/bold}",
            `  {dim}Updated:{/dim}   ${new Date(this.context.timestamp).toLocaleTimeString()}`,
            "",
            "{dim}Press 'r' to reload{/dim}",
        ].join("\n");

        this.text.setContent(content);
    }

    public focus() {
        this.text.focus();
    }
}
