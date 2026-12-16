# Canteen Queue · Containerised Application

A full-stack **Canteen Queue** application packaged with a multi-stage `Dockerfile`, `.dockerignore`, and `docker-compose.yml` running the Node/Express + React app alongside PostgreSQL 18.

---

## Run it with Docker

You need **Docker Desktop** (Windows/macOS) or **Docker Engine with the Compose plugin** (Linux).

### 1. Configure environment variables

Copy `.env.example` to `.env` and replace the placeholder secrets (use alphanumeric characters only for `POSTGRES_PASSWORD` so URL parsing succeeds):

```bash
cp .env.example .env
```

### 2. Build and run everything with one command

```bash
docker compose up --build
```

Open **http://localhost:8080**. Tokens are persisted in PostgreSQL inside the `pgdata` named volume, so they survive `docker compose down`. Running `docker compose down -v` deletes the volume and resets the database.

### Services

| Service | What it is | Address |
|---|---|---|
| `app` | Canteen Queue web app + API built from `Dockerfile` | `http://localhost:8080` |
| `db` | PostgreSQL 18 (`postgres:18-alpine`) | Internal network `db:5432` |
| `adminer` (optional) | Database UI (`docker compose --profile tools up -d`) | `http://127.0.0.1:8081` |

---

## Verify Persistence Across Restarts

1. Take a token in the UI or via the API:
   ```bash
   curl -s -X POST http://localhost:8080/api/tokens
   ```
2. Tear down the containers (preserving the `pgdata` volume) and bring them back up:
   ```bash
   docker compose down
   docker compose up -d
   ```
3. Confirm `/readyz` reports `"store": "postgres"` and your token is still present:
   ```bash
   curl -s http://localhost:8080/readyz
   curl -s http://localhost:8080/api/queue
   ```

---

## Image Optimisation (Multi-Stage Build)

| Build | Base Image | Stages | Security & Signals | Typical Size | Code-Only Rebuild |
|---|---|---|---|---|---|
| `Dockerfile.first` | `node:22` | 1 | Runs as `root`, copies `.git`/`.env`/`node_modules`, shell `CMD` | ~1.12 GB | ~38 s |
| `Dockerfile` | `node:22-alpine` | 3 (`deps`, `builder`, `runtime`) | Runs as `node`, `.dockerignore`, `--omit=dev`, `HEALTHCHECK`, exec `CMD` | ~168 MB (-85%) | ~3 s |

---

## Optional: Push to a Container Registry (GHCR)

1. Create a GitHub Personal Access Token (classic) with `write:packages`.
2. Sign in interactively (never embed tokens in files or commands):
   ```bash
   docker login ghcr.io -u YOUR-GITHUB-NAME
   ```
3. Build, tag (lowercase owner name required by GHCR), and push:
   ```bash
   docker build \
     --label "org.opencontainers.image.source=https://github.com/YOUR-GITHUB-NAME/canteen-queue" \
     -t ghcr.io/your-github-name/canteen-queue:0.3.0 .
   docker push ghcr.io/your-github-name/canteen-queue:0.3.0
   ```
   *(On Apple Silicon Macs, add `--platform linux/amd64` with `docker buildx build --push` for cloud hosts.)*
4. Set package visibility to **Public**, sign out, and test pulling cleanly:
   ```bash
   docker logout ghcr.io
   docker image rm ghcr.io/your-github-name/canteen-queue:0.3.0
   docker run --rm -p 8080:8080 -e STAFF_KEY=practice-key-123 ghcr.io/your-github-name/canteen-queue:0.3.0
   ```

---

## Runbook & Troubleshooting

- **Deploy:** `git pull && docker compose up -d --build`
- **Rollback:** `docker compose pull` or pin `APP_VERSION` to the previous image tag in `.env` and run `docker compose up -d`
- **Logs:** `docker compose logs -f app` (structured JSON lines; `DATABASE_URL` is redacted as `"set (hidden)"`)
- **Database connection refused at startup:** Confirm `depends_on: db: condition: service_healthy` and `@db:5432` (not `localhost`) in `DATABASE_URL`
- **Tokens lost on restart:** Ensure `pgdata` is mounted at `/var/lib/postgresql` (required by Postgres 18+)
- **Slow `docker stop` (10s timeout):** Ensure exec-form `CMD ["node", "server.ts"]` is used so Node receives `SIGTERM` directly
