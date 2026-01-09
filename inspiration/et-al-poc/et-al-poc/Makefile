.PHONY: build run test ui

build:
	cargo build --workspace

run:
	cargo run -p runner -- --config ./config/config.toml --hosted ./config/hosted_ai.yaml

test:
	cargo test --workspace

ui:
	cd ui && python app/app.py
