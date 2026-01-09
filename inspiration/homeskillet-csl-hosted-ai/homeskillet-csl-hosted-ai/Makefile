# Makefile — one command build for Rust workspace + PyO3 (maturin) + WASM
# Usage:
#   make init            # create venv and install Python deps (mlx, mlx-lm, maturin, wasm-pack)
#   make build           # build everything (rust, py wheel (dev), wasm)
#   make build-rs        # cargo build --workspace
#   make run             # run Axum service
#   make test            # cargo test across workspace
#   make build-py        # maturin develop for pyffi crate
#   make wheel           # maturin build (produce wheel)
#   make build-wasm      # wasm-pack build for wasm_classifier
#   make clean           # clean all artifacts
#   make fmt             # rustfmt workspace

# ---------- Config ----------
PY ?= python3
VENV ?= .venv
# path to pyffi crate
PYFFI_DIR := crates/pyffi
# path to wasm crate
WASM_DIR := crates/wasm_classifier

# ---------- Helpers ----------
ifeq ($(shell uname -s),Darwin)
OS := macos
else
OS := linux
endif

# ensure venv/bin is on PATH for maturin/wasm-pack we install into venv
export PATH := $(abspath $(VENV))/bin:$(PATH)

# ---------- Setup ----------
.PHONY: init
init: $(VENV)/bin/activate
	@echo "[init] Installing Python deps into $(VENV)"
	$(VENV)/bin/pip install -U pip
	# MLX + runtime (Apple Silicon). On Linux, adjust as needed.
	$(VENV)/bin/pip install mlx mlx-lm
	# build tools
	$(VENV)/bin/pip install maturin==1.*  
	# wasm-pack (if not present), install via cargo if available
	@if ! command -v wasm-pack >/dev/null 2>&1; then \
	  echo "[init] Installing wasm-pack via cargo (requires Rust)"; \
	  cargo install wasm-pack; \
	fi
	@echo "[init] done"

$(VENV)/bin/activate:
	@echo "[venv] Creating $(VENV)"
	$(PY) -m venv $(VENV)

# ---------- Build all ----------
.PHONY: build
build: build-rs build-py build-wasm
	@echo "[build] all targets built"

# ---------- Rust ----------
.PHONY: build-rs
build-rs:
	@echo "[rust] Building core Rust components (excluding PyO3 extension)"
	cargo build -p service -p orchestrator -p wasm_classifier
	@echo "[rust] Use 'make build-py' for Python extension module"

.PHONY: run
run:
	cargo run -p service

.PHONY: test
test:
	cargo test --workspace

.PHONY: fmt
fmt:
	cargo fmt --all

# ---------- PyO3 / maturin ----------
.PHONY: build-py
build-py: $(VENV)/bin/activate
	@echo "[pyffi] maturin develop (editable install) in venv"
	cd $(PYFFI_DIR) && maturin develop

.PHONY: wheel
wheel: $(VENV)/bin/activate
	@echo "[pyffi] maturin build (wheel)"
	cd $(PYFFI_DIR) && maturin build --release
	@echo "[pyffi] wheel(s) at $(PYFFI_DIR)/target/wheels/"

# ---------- WASM ----------
.PHONY: build-wasm
build-wasm:
	cd $(WASM_DIR) && wasm-pack build --release --target web
	@echo "[wasm] output in $(WASM_DIR)/pkg"

# ---------- Clean ----------
.PHONY: clean
clean:
	cargo clean
	@if [ -d "$(WASM_DIR)/pkg" ]; then rm -rf "$(WASM_DIR)/pkg"; fi
	@if [ -d "$(PYFFI_DIR)/target" ]; then rm -rf "$(PYFFI_DIR)/target"; fi
	@echo "[clean] done"
