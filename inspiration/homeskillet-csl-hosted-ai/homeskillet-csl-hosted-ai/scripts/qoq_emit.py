#!/usr/bin/env python3
"""
QoQ Manifest Emitter
Walks the repo, extracts a file tree, a very light symbol index, and
naive flow edges (imports/calls) where we can detect them cheaply.
Emits qoq.manifest.json at repo root.
"""
import os, re, json, time, subprocess, sys
from pathlib import Path

ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".")

exts = {".ts",".tsx",".js",".jsx",".py",".rs",".go"}
ignore_dirs = {".git","node_modules","dist","build","target",".venv","__pycache__",".next",".turbo",".pnpm","mcp-webstack_qoq_patched","homeskillet-csl-main_qoq_patched"}

def git_hash():
    try:
        h = subprocess.check_output(["git","rev-parse","HEAD"], cwd=ROOT).decode().strip()
        return "git:" + h
    except Exception:
        return "unknown"

def build_tree():
    tree = []
    for p, dnames, fnames in os.walk(ROOT):
        d = Path(p)
        # prune
        dnames[:] = [x for x in dnames if x not in ignore_dirs]
        rel = d.relative_to(ROOT)
        if str(rel) != ".":
            tree.append({"id": f"dir:{rel.as_posix()}", "kind":"dir"})
        for f in fnames:
            fp = d / f
            try:
                size = fp.stat().st_size
            except Exception:
                size = 0
            relf = fp.relative_to(ROOT).as_posix()
            tree.append({"id": f"file:{relf}", "kind":"file", "size": size})
    return tree

sym_pat = re.compile(r"\b(export\s+(?:function|const|class)\s+([A-Za-z0-9_]+))|\bdef\s+([A-Za-z0-9_]+)\s*\(|\b(pub\s+(?:fn|struct)\s+([A-Za-z0-9_]+))")
import_pat = re.compile(r"\bimport\s+.*?from\s+[\"\'](.+?)[\"\']|^\s*#\s*import:\s*(.+)$")
call_pat = re.compile(r"([A-Za-z_][A-Za-z0-9_]*)\s*\(")

def list_symbols_and_flows():
    symbols = []
    flows = []
    files = [Path(x[5:]) for x in [n['id'] for n in manifest_tree if n['kind']=='file'] if x.startswith('file:')]
    for f in files:
        if f.suffix not in exts: 
            continue
        fp = ROOT / f
        try:
            src = fp.read_text(errors="ignore")
        except Exception:
            continue
        # exports / defs
        for m in sym_pat.finditer(src):
            name = None
            for i in range(2,6):
                if m.group(i):
                    name = m.group(i); break
            if name:
                symbols.append({"id": f"sym:{f.as_posix()}#{name}", "file": f.as_posix(), "export": name})

        # imports (rough)
        for m in import_pat.finditer(src):
            mod = m.group(1) or m.group(2)
            if not mod: 
                continue
            flows.append({"from": f"file:{f.as_posix()}", "to": mod, "edge":"imports"})

        # calls (very rough heuristic)
        called = set()
        for m in call_pat.finditer(src):
            callee = m.group(1)
            if callee and callee not in {"if","for","while","switch","return","match","print"}:
                called.add(callee)
        for c in sorted(called):
            flows.append({"from": f"file:{f.as_posix()}", "to": c, "edge":"calls"})
    return symbols, flows

def load_contracts():
    cov = ROOT / "covenant.json"
    if cov.exists():
        try:
            j = json.loads(cov.read_text())
            return j.get("contracts", [])
        except Exception:
            return []
    return []

manifest_tree = build_tree()
symbols, flows = list_symbols_and_flows()

out = {
    "version": "0.2.0",
    "repo": {"root": ".", "hash": git_hash()},
    "tree": manifest_tree,
    "symbols": symbols,
    "flows": flows,
    "contracts": load_contracts(),
    "status": {"generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
}

Path("qoq.manifest.json").write_text(json.dumps(out, indent=2))
print("wrote qoq.manifest.json with", len(manifest_tree), "nodes,", len(symbols), "symbols,", len(flows), "flows")