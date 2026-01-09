import os
import reflex as rx
from fastapi import FastAPI
from app.pages.index import index
from app.state import POCState

# Reflex app
app = rx.App(state=POCState)
app.add_page(index, route="/")

# FastAPI under /api
api = FastAPI()

@app.api.add_api_route("/api/toggle_phase", methods=["POST"])
def toggle_phase(payload: dict):
    # Lightweight file toggle for demo purposes
    cfg_path = os.path.join(os.path.dirname(__file__), "..", "..", "config", "config.toml")
    with open(cfg_path, "r", encoding="utf-8") as f:
        content = f.read()
    p = payload.get("phase")
    flag = payload.get("active", True)
    key = f"phase{p}_active"
    new_lines = []
    for line in content.splitlines():
        if line.strip().startswith(key):
            new_lines.append(f"{key} = {'true' if flag else 'false'}")
        else:
            new_lines.append(line)
    with open(cfg_path, "w", encoding="utf-8") as f:
        f.write("\n".join(new_lines))
    return {"ok": True}

if __name__ == "__main__":
    app.run()
