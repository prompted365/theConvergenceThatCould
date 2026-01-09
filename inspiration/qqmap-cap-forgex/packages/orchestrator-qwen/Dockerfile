FROM rust:1.78 as builder
WORKDIR /app
COPY ../../Cargo.toml ../../Cargo.lock* ./
COPY ../trust-layer-rs/Cargo.toml ../ucoin-mint-policy/Cargo.toml ../superme/Cargo.toml ./
COPY . ./packages/orchestrator-qwen
COPY ../trust-layer-rs ./packages/trust-layer-rs
COPY ../ucoin-mint-policy ./packages/ucoin-mint-policy
COPY ../superme ./packages/superme
RUN cargo build -p orchestrator-qwen --release

FROM debian:bookworm-slim
WORKDIR /app
COPY --from=builder /app/target/release/orchestrator-qwen /usr/local/bin/orchestrator-qwen
EXPOSE 8080
CMD ["orchestrator-qwen"]
