## Run it with Docker

<!-- Add this section to your README and replace the placeholders. Put the screenshots in docs/screenshots/. -->

You need Docker Desktop (or Docker Engine with the Compose plugin). Then, in this folder:

```
cp .env.example .env        # then change every value in .env
docker compose up --build
```

Open http://localhost:8080. The app keeps its tokens in Postgres, in the `pgdata` volume, so they survive
`docker compose down`. `docker compose down -v` deletes them.

| Service | What it is | Address |
|---|---|---|
| app | Canteen Queue, built from `Dockerfile` | http://localhost:8080 |
| db | Postgres 18 (Alpine) | only inside Compose, at `db:5432` |
| adminer (optional) | Database browser: `docker compose --profile tools up -d` | http://localhost:8081 |

### The image

| | Size | Notes |
|---|---|---|
| `Dockerfile.first` (node:26, one stage) | <size> | <what was wrong with it> |
| `Dockerfile` (node:26-alpine, two stages) | <size> | <reduction, and the three changes that mattered most> |

Published at: `<ghcr.io/your-github-name/canteen-queue:0.3.0 or your Docker Hub address>`

### Screenshots

- `docs/screenshots/compose-up.png`: both services running, the database healthy
- `docs/screenshots/smoke-check.png`: the smoke check passing after `docker compose down` and `up`
- `docs/screenshots/package.png`: the public package page
