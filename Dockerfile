# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183
FROM oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d AS bun

FROM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS node

FROM rust:1.100.1-slim-trixie@sha256:391b75c3f92c9be38199a8c5b93a4e05394f1b33e288aac99f327706f918a578 AS dev
RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential file git libayatana-appindicator3-dev \
    librsvg2-dev libssl-dev libwebkit2gtk-4.1-dev libxdo-dev pkg-config \
    && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY rust-toolchain.toml /usr/local/share/rust-toolchain/
WORKDIR /usr/local/share/rust-toolchain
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
ENTRYPOINT ["sh", "-c", "bun install --frozen-lockfile && exec \"$@\"", "--"]
CMD ["bun", "run", "test:watch"]
