import reflex as rx

class POCState(rx.State):
    phase1_active: bool = True
    phase2_active: bool = True
    phase3_active: bool = True
    phase4_active: bool = False
