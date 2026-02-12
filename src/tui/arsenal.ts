/**
 * MCP Arsenal Panel
 * Displays available MCP servers from mcp-servers.json
 */

import blessed from "blessed";
import { readFile, writeFile } from "fs/promises";
import { join } from "path";

interface McpServer {
    command: string;
    args: string[];
    description?: string;
    tags?: string[];
    disabled?: boolean;
}

interface McpConfig {
    mcpServers: Record<string, McpServer>;
}

export class McpArsenal {
    private box: blessed.Widgets.BoxElement;
    private list: blessed.Widgets.ListElement;
    private servers: Map<string, McpServer> = new Map();

    constructor(screen: blessed.Widgets.Screen) {
        // Container box
        this.box = blessed.box({
            parent: screen,
            top: 0,
            left: 0,
            width: "33%",
            height: "90%",
            border: {
                type: "line",
            },
            style: {
                border: {
                    fg: "green",
                },
                focus: {
                    border: {
                        fg: "cyan",
                    },
                },
            },
            label: " ⚔️  MCP Arsenal ",
            tags: true,
        });

        // List of servers
        this.list = blessed.list({
            parent: this.box,
            top: 0,
            left: 0,
            width: "100%-2",
            height: "100%-2",
            keys: true,
            vi: true,
            mouse: true,
            tags: true,
            scrollbar: {
                ch: "█",
                style: {
                    fg: "cyan",
                },
            },
            style: {
                selected: {
                    bg: "blue",
                    fg: "white",
                    bold: true,
                },
                item: {
                    fg: "white",
                },
            },
        });

        this.setupInteractions();
    }

    private setupInteractions() {
        // Space to toggle enable/disable
        this.list.key(["space"], async () => {
            await this.toggleServer();
        });

        // Enter to show info
        this.list.key(["enter"], () => {
            this.showServerInfo();
        });

        // 'i' for info as well
        this.list.key(["i"], () => {
            this.showServerInfo();
        });
    }

    private async toggleServer() {
        const selectedIndex = (this.list as any).selected;
        const serverNames = Array.from(this.servers.keys());
        const serverName = serverNames[selectedIndex];
        const server = this.servers.get(serverName);

        if (!server) return;

        // Toggle disabled state
        server.disabled = !server.disabled;

        // Update the config file
        try {
            const configPath = join(process.cwd(), "mcp-servers.json");
            const configContent = await readFile(configPath, "utf-8");
            const config: McpConfig = JSON.parse(configContent);
            
            config.mcpServers[serverName].disabled = server.disabled;
            
            await writeFile(
                configPath,
                JSON.stringify(config, null, 2),
                "utf-8"
            );

            // Reload the list to reflect changes
            await this.load();
            
            // Restore selection
            this.list.select(selectedIndex);
            this.box.screen.render();
        } catch (error) {
            // Show error message
            const errorBox = blessed.box({
                parent: this.box.screen,
                top: "center",
                left: "center",
                width: "50%",
                height: "30%",
                border: { type: "line" },
                style: { border: { fg: "red" } },
                label: " Error ",
                content: `Failed to toggle server:\n${error.message}\n\nPress ESC to close`,
                tags: true,
            });

            errorBox.key(["escape"], () => {
                errorBox.destroy();
                this.box.screen.render();
            });

            errorBox.focus();
            this.box.screen.render();
        }
    }

    private showServerInfo() {
        const selectedIndex = (this.list as any).selected;
        const serverNames = Array.from(this.servers.keys());
        const serverName = serverNames[selectedIndex];
        const server = this.servers.get(serverName);

        if (!server) return;

        const infoBox = blessed.box({
            parent: this.box.screen,
            top: "center",
            left: "center",
            width: "60%",
            height: "60%",
            border: {
                type: "line",
            },
            style: {
                border: {
                    fg: "yellow",
                },
            },
            label: ` ${serverName} `,
            content: [
                `{bold}Command:{/bold} ${server.command}`,
                `{bold}Args:{/bold} ${server.args.join(" ")}`,
                `{bold}Description:{/bold} ${server.description || "N/A"}`,
                `{bold}Tags:{/bold} ${server.tags?.join(", ") || "none"}`,
                `{bold}Status:{/bold} ${server.disabled ? "{red-fg}Disabled{/red-fg}" : "{green-fg}Enabled{/green-fg}"}`,
                "",
                "{dim}Press SPACE to toggle | ESC to close{/dim}",
            ].join("\n"),
            tags: true,
        });

        infoBox.key(["escape"], () => {
            infoBox.destroy();
            this.list.focus();
            this.box.screen.render();
        });

        infoBox.key(["space"], async () => {
            infoBox.destroy();
            await this.toggleServer();
        });

        infoBox.focus();
        this.box.screen.render();
    }

    public async load() {
        try {
            const configPath = join(process.cwd(), "mcp-servers.json");
            const configContent = await readFile(configPath, "utf-8");
            const config: McpConfig = JSON.parse(configContent);

            this.servers.clear();
            const items: string[] = [];

            for (const [name, server] of Object.entries(config.mcpServers)) {
                this.servers.set(name, server);

                const status = server.disabled ? "{red-fg}●{/red-fg}" : "{green-fg}●{/green-fg}";
                const tags = server.tags ? `{dim}[${server.tags.join(",")}]{/dim}` : "";
                items.push(`${status} {bold}${name}{/bold} ${tags}`);
            }

            this.list.setItems(items);
        } catch (error) {
            this.list.setItems([
                "{red-fg}✗ Failed to load mcp-servers.json{/red-fg}",
                `{dim}${error.message}{/dim}`,
            ]);
        }
    }

    public async reload() {
        await this.load();
    }

    public focus() {
        this.list.focus();
    }
}
