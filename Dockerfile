# syntax=docker/dockerfile:1
FROM oven/bun:1.4.5-slim@sha256:b780593f3e10918cbdaec3d5a08d52224b9198069a65eb47812085c2ec007643 AS bun

FROM node:26-slim@sha256:0266f6c9d930c7e62881a56f737231ea23fc02b0e96703da0784a09032f71389 AS node

# Keep the tag equal to the channel in rust-toolchain.toml; the image then already holds the pinned toolchain.
FROM rust:1.100.1-slim-trixie@sha256:391b75c3f92c9be38199a8c5b93a4e05394f1b33e288aac99f327706f918a578 AS dev
# Tauri's Linux build dependencies (https://v2.tauri.app/start/prerequisites/#linux): the crate links WebKitGTK, so clippy and the tests need them even though the window never opens here.
RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential file git libayatana-appindicator3-dev \
    librsvg2-dev libssl-dev libwebkit2gtk-4.1-dev libxdo-dev pkg-config \
    && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY rust-toolchain.toml /usr/local/share/rust-toolchain/
WORKDIR /usr/local/share/rust-toolchain
# Installs whatever rust-toolchain.toml names, so a channel bump without an image bump still gets the right toolchain and components.
RUN rustup toolchain install \
    && ln -s bun /usr/local/bin/bunx \
    && git config --system safe.directory /app \
    && useradd --create-home --uid 1000 dev \
    && install -d "$CARGO_HOME/registry" \
    && chown -R dev:dev "$CARGO_HOME" \
    && install -d -o dev -g dev /app/app/node_modules /cargo-target
ENV CARGO_TARGET_DIR=/cargo-target
WORKDIR /app/app
USER dev
# The node_modules volume goes stale when the lockfile changes, so every start reinstalls; a no-op install takes milliseconds.
ENTRYPOINT ["sh", "-c", "bun install --frozen-lockfile && exec \"$@\"", "--"]
CMD ["bun", "run", "test:watch"]
