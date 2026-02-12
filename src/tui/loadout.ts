/**
 * Loadout Panel
 * Displays active MCP servers and their available tools
 */

import blessed from "blessed";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

interface McpLoadout {
    name: string;
    status: "running" | "stopped" | "error";
    tools: string[];
}

export class LoadoutPanel {
    private box: blessed.Widgets.BoxElement;
    private list: blessed.Widgets.ListElement;
    private loadouts: Map<string, McpLoadout> = new Map();

    constructor(screen: blessed.Widgets.Screen) {
        this.box = blessed.box({
            parent: screen,
            top: 0,
            left: "67%",
            width: "33%",
            height: "90%",
            border: {
                type: "line",
            },
            style: {
                border: {
                    fg: "magenta",
                },
                focus: {
                    border: {
                        fg: "cyan",
                    },
                },
            },
            label: " 🔫 Active Loadout ",
            tags: true,
        });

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
                    fg: "magenta",
                },
            },
            style: {
                selected: {
                    bg: "magenta",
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
        this.list.key(["enter"], () => {
            this.showLoadoutDetails();
        });
    }

    private showLoadoutDetails() {
        const selectedIndex = (this.list as any).selected;
        const loadoutNames = Array.from(this.loadouts.keys());
        const loadoutName = loadoutNames[selectedIndex];
        const loadout = this.loadouts.get(loadoutName);

        if (!loadout) return;

        const statusColor =
            loadout.status === "running"
                ? "green"
                : loadout.status === "error"
                  ? "red"
                  : "yellow";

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
                    fg: "magenta",
                },
            },
            label: ` ${loadoutName} `,
            content: [
                `{bold}Status:{/bold} {${statusColor}-fg}${loadout.status.toUpperCase()}{/${statusColor}-fg}`,
                "",
                "{bold}Available Tools:{/bold}",
                ...loadout.tools.map((t) => `  • ${t}`),
                "",
                "{dim}Press ESC to close{/dim}",
            ].join("\n"),
            tags: true,
            scrollable: true,
            keys: true,
            vi: true,
        });

        infoBox.key(["escape"], () => {
            infoBox.destroy();
            this.box.screen.render();
        });

        infoBox.focus();
        this.box.screen.render();
    }

    public async load() {
        await this.fetchLoadouts();
        this.render();
    }

    public async refresh() {
        await this.load();
    }

    private async fetchLoadouts() {
        try {
            const { stdout } = await execAsync("claude mcp list 2>&1");

            this.loadouts.clear();

            if (stdout.includes("No MCP servers")) {
                this.loadouts.set("none", {
                    name: "none",
                    status: "stopped",
                    tools: [],
                });
                return;
            }

            // Parse claude mcp list output
            const lines = stdout.split("\n").filter((l) => l.trim());

            // For now, create mock data
            // TODO: Implement actual MCP introspection
            this.loadouts.set("meetgeek-torque", {
                name: "meetgeek-torque",
                status: "running",
                tools: [
                    "list_meetings",
                    "get_meeting",
                    "search_meetings",
                    "get_transcript",
                    "analyze_meeting",
                ],
            });
        } catch (error) {
            this.loadouts.set("error", {
                name: "error",
                status: "error",
                tools: [],
            });
        }
    }

    private render() {
        const items: string[] = [];

        if (this.loadouts.size === 0) {
            items.push("{yellow-fg}No active MCPs{/yellow-fg}");
        } else {
            for (const [name, loadout] of this.loadouts.entries()) {
                const statusIcon =
                    loadout.status === "running"
                        ? "{green-fg}▶{/green-fg}"
                        : loadout.status === "error"
                          ? "{red-fg}✗{/red-fg}"
                          : "{yellow-fg}■{/yellow-fg}";

                items.push(
                    `${statusIcon} {bold}${name}{/bold} {dim}(${loadout.tools.length} tools){/dim}`
                );
            }
        }

        this.list.setItems(items);
    }

    public focus() {
        this.list.focus();
    }
}
