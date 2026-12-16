# Task 3 checklist: containerise the application

## The image

- [ ] Dockerfile.first built and measured
- [ ] Dockerfile TODOs filled in: two stages, small pinned base, npm ci --omit=dev
- [ ] Runs as node, has a HEALTHCHECK and an exec-form CMD
- [ ] docker stop returns in about a second
- [ ] Size reduction measured (at least half)

## Compose

- [ ] .env made from .env.example and never committed
- [ ] compose.yaml TODOs filled in
- [ ] docker compose up --build starts both services; the database turns healthy
- [ ] The smoke check passes with --write --expect-store postgres
- [ ] A token survives docker compose down and up (--check-remembered)

## Registry

- [ ] Image pushed to GHCR or Docker Hub with a version tag
- [ ] Visible to anyone: pulled again after signing out
- [ ] Token kept only in a password manager, deleted after review

## Before you submit

- [ ] tools/check-docker.mjs shows no FAIL line, and every WARN is explained
- [ ] README has the "Run it with Docker" section with screenshots
- [ ] container-record.xlsx says Ready: Yes and is in docs/
