FROM rust:1.82-slim AS build

WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release --locked

FROM debian:bookworm-slim

WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/target/release/welcome_bot /usr/local/bin/welcome_bot
COPY .env.example ./.env.example
ENV LOG_LEVEL=INFO
CMD ["welcome_bot"]
