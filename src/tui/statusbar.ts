/**
 * Status Bar
 * Displays current status and keyboard shortcuts
 */

import blessed from "blessed";

export class StatusBar {
    private box: blessed.Widgets.BoxElement;

    constructor(screen: blessed.Widgets.Screen) {
        this.box = blessed.box({
            parent: screen,
            bottom: 0,
            left: 0,
            width: "100%",
            height: 3,
            border: {
                type: "line",
            },
            style: {
                border: {
                    fg: "white",
                },
                fg: "white",
                bg: "black",
            },
            tags: true,
        });

        this.showShortcuts();
    }

    private showShortcuts() {
        const shortcuts = [
            "{cyan-fg}Tab{/cyan-fg}=Next",
            "{cyan-fg}r{/cyan-fg}=Reload",
            "{cyan-fg}?{/cyan-fg}=Help",
            "{cyan-fg}q{/cyan-fg}=Quit",
        ].join(" │ ");

        this.box.setContent(`  ${shortcuts}`);
    }

    public setStatus(message: string) {
        const shortcuts = [
            "{cyan-fg}Tab{/cyan-fg}=Next",
            "{cyan-fg}r{/cyan-fg}=Reload",
            "{cyan-fg}?{/cyan-fg}=Help",
            "{cyan-fg}q{/cyan-fg}=Quit",
        ].join(" │ ");

        this.box.setContent(`  {bold}${message}{/bold}\n  ${shortcuts}`);
    }
}
