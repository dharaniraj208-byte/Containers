# How to submit Task 3

Submit **one link**: the same public repository as Tasks 1 and 2.

The reviewer will look for:

1. **Dockerfile**: two stages, `node:26-alpine` (or another small, pinned base), `npm ci --omit=dev`, only `src`,
   `public` and `package.json` copied, `USER node`, a HEALTHCHECK and an exec-form CMD. `Dockerfile.first` may stay as
   the "before".
2. **.dockerignore** with at least `node_modules`, `.git` and `.env`.
3. **compose.yaml** (the task calls it docker-compose.yml, the older name; Docker accepts both) running the app with
   Postgres: settings from `.env`, a health check, `depends_on` with `service_healthy`, and a named volume at the right
   path. **.env.example** committed; **.env never**.
4. **README "Run it with Docker"**: the one command, the services, the sizes before and after, the registry address,
   and screenshots in `docs/screenshots/`.
5. **The image in a public registry** (GHCR or Docker Hub).
6. **Your record**: `docs/container-record.xlsx`, saying Ready: Yes, with the checker's table.

Before you submit: `node tools/check-docker.mjs` shows no FAIL line, and `git log --all -- .env` prints nothing (no
`.env` was ever committed).
