import reflex as rx

def index() -> rx.Component:
    return rx.vstack(
        rx.heading("et-al-poc UI", size="7"),
        rx.text("Toggle phases and inspect status.", size="4"),
        rx.hstack(
            phase_toggle(1), phase_toggle(2), phase_toggle(3), phase_toggle(4),
            spacing="4"
        ),
        width="100%",
        spacing="6",
        padding="6",
    )

def phase_toggle(n: int) -> rx.Component:
    label = f"Phase {n}"
    key = f"phase{n}_active"
    return rx.hstack(
        rx.text(label, size="3"),
        rx.switch(default_checked=True, on_change=rx.call_api("/api/toggle_phase", {"phase": n, "active": rx.vars.toggle()})),
        spacing="3",
    )
