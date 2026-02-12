#!/usr/bin/env node
/**
 * Operation Torque - Mission Control TUI
 * Boot layer for managing MCP arsenal, loadout, and context
 */

import blessed from "blessed";
import { McpArsenal } from "./arsenal.js";
import { ContextPanel } from "./context.js";
import { LoadoutPanel } from "./loadout.js";
import { StatusBar } from "./statusbar.js";

export class TorqueTUI {
    private screen: blessed.Widgets.Screen;
    private arsenal: McpArsenal;
    private context: ContextPanel;
    private loadout: LoadoutPanel;
    private statusBar: StatusBar;
    private panels: Array<McpArsenal | ContextPanel | LoadoutPanel>;
    private currentPanelIndex: number = 0;

    constructor() {
        // Create the blessed screen
        this.screen = blessed.screen({
            smartCSR: true,
            title: "⚡ Operation Torque - Mission Control",
            fullUnicode: true,
        });

        // Initialize panels
        this.arsenal = new McpArsenal(this.screen);
        this.context = new ContextPanel(this.screen);
        this.loadout = new LoadoutPanel(this.screen);
        this.statusBar = new StatusBar(this.screen);

        // Track panels for navigation
        this.panels = [this.arsenal, this.context, this.loadout];

        this.setupKeyBindings();
        this.render();
    }

    private setupKeyBindings() {
        // Global quit
        this.screen.key(["q", "C-c"], () => {
            return process.exit(0);
        });

        // Tab navigation - cycle forward through panels
        this.screen.key(["tab"], () => {
            this.currentPanelIndex = (this.currentPanelIndex + 1) % this.panels.length;
            this.panels[this.currentPanelIndex].focus();
            this.screen.render();
        });

        // Shift+Tab reverse navigation - cycle backward through panels
        this.screen.key(["S-tab"], () => {
            this.currentPanelIndex = (this.currentPanelIndex - 1 + this.panels.length) % this.panels.length;
            this.panels[this.currentPanelIndex].focus();
            this.screen.render();
        });

        // Left/Right arrow keys for panel navigation
        this.screen.key(["left"], () => {
            this.currentPanelIndex = (this.currentPanelIndex - 1 + this.panels.length) % this.panels.length;
            this.panels[this.currentPanelIndex].focus();
            this.screen.render();
        });

        this.screen.key(["right"], () => {
            this.currentPanelIndex = (this.currentPanelIndex + 1) % this.panels.length;
            this.panels[this.currentPanelIndex].focus();
            this.screen.render();
        });

        // Reload MCP config
        this.screen.key(["r"], async () => {
            this.statusBar.setStatus("Reloading MCP configuration...");
            await this.arsenal.reload();
            this.statusBar.setStatus("✓ Configuration reloaded");
            this.screen.render();
        });

        // Help
        this.screen.key(["?", "h"], () => {
            this.showHelp();
        });
    }

    private showHelp() {
        const helpBox = blessed.box({
            parent: this.screen,
            top: "center",
            left: "center",
            width: "50%",
            height: "50%",
            border: {
                type: "line",
            },
            style: {
                border: {
                    fg: "cyan",
                },
            },
            label: " Help ",
            content: [
                "{bold}Operation Torque - Mission Control{/bold}",
                "",
                "{cyan-fg}Navigation:{/cyan-fg}",
                "  Tab/→     - Next panel",
                "  Shift+Tab/← - Previous panel",
                "  ↑/↓       - Scroll within panel",
                "",
                "{cyan-fg}Actions:{/cyan-fg}",
                "  Space     - Toggle MCP on/off (Arsenal)",
                "  Enter/i   - Show details",
                "  r         - Reload MCP config",
                "  h or ?    - Show this help",
                "  q or ^C   - Quit",
                "",
                "{cyan-fg}Panels:{/cyan-fg}",
                "  Arsenal   - Available MCP servers",
                "  Loadout   - Active MCPs & tools",
                "  Context   - Current environment",
                "",
                "{dim}Press ESC or Enter to close{/dim}",
            ].join("\n"),
            tags: true,
        });

        helpBox.key(["escape", "enter"], () => {
            helpBox.destroy();
            this.screen.render();
        });

        helpBox.focus();
        this.screen.render();
    }

    private async render() {
        // Initial load
        await this.arsenal.load();
        await this.context.load();
        await this.loadout.load();

        this.statusBar.setStatus("✓ Mission Control online");

        // Focus first panel
        this.currentPanelIndex = 0;
        this.panels[this.currentPanelIndex].focus();

        // Render the screen
        this.screen.render();
    }

    public start() {
        // Auto-refresh every 5 seconds
        setInterval(async () => {
            await this.loadout.refresh();
            await this.context.refresh();
            this.screen.render();
        }, 5000);
    }
}

// Launch Mission Control
if (require.main === module) {
    const tui = new TorqueTUI();
    tui.start();
}
