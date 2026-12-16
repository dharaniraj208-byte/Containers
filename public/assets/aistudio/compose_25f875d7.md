# Run the app and its database with Docker Compose

Task 2's app kept tokens in memory, so a restart lost them. With `DATABASE_URL` set it keeps them in Postgres. Compose
runs both containers together, on a private network where each service is reached by its name (`db`).

## 1. Settings: .env

```
cp .env.example .env
```

(On Windows PowerShell: `Copy-Item .env.example .env`.) Then change every value in `.env`: a password of letters and
digits only (it goes inside an address, where `@`, `:` and `/` would break it), and a staff key of 12 characters or
more. `.gitignore` already ignores `.env`; check with `git status` that it is not listed. Compose reads `.env` by
itself and puts the values into `compose.yaml` wherever it says `${NAME}`:

- `${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD in .env}` stops with that message when the value is missing.
- `${POSTGRES_USER:-canteen}` uses `canteen` when the value is missing.

## 2. Fill in the TODOs in compose.yaml

**The app's database address.** Inside Compose, the database's host name is its service name:

```yaml
      DATABASE_URL: postgresql://${POSTGRES_USER:-canteen}:${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD in .env}@db:5432/${POSTGRES_DB:-canteen}
```

**Start the app only when the database is ready.** A plain `depends_on: [db]` only waits for the database container to
*start*, not for Postgres to accept connections:

```yaml
    depends_on:
      db:
        condition: service_healthy
```

**The database's health check.** `pg_isready` is part of the Postgres image. `$$` tells Compose to leave the `$` for the
container's shell:

```yaml
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
      interval: 5s
      timeout: 3s
      retries: 10
      start_period: 10s
```

**A named volume, at the right path.** Postgres 18 images keep their data under `/var/lib/postgresql`; versions 17 and
older used `/var/lib/postgresql/data`, which is what most older guides show. Mount the wrong one and the data quietly
goes into a temporary place:

```yaml
    volumes:
      - pgdata:/var/lib/postgresql
```

and, at the end of the file, at the top level:

```yaml
volumes:
  pgdata:
```

Then run `node tools/check-docker.mjs` again: the Compose lines should all pass.

## 3. One command

```
docker compose up --build
```

Watch the log: the database starts, its health check turns healthy, then the app logs `started` with
`"store":"postgres"`. Open http://localhost:8080 and take a token. In a second terminal, prove it from outside:

```
node tools/smoke-check.mjs http://localhost:8080 --write --expect-store postgres --remember ../smoke-token.txt
```

(`../` keeps the file outside your repository.)

## 4. Prove the data survives

```
docker compose down
docker compose up -d
node tools/smoke-check.mjs http://localhost:8080 --check-remembered ../smoke-token.txt
```

The token taken before `down` is still there, because it lives in the `pgdata` volume, not in a container. Screenshot
the passing check. (`docker compose down -v` would delete the volume, and the check would then fail: try it only if
you want to see that.)

## 5. Optional: look inside the database

```
docker compose --profile tools up -d
```

starts Adminer on http://localhost:8081 (only on your own computer: the port is bound to 127.0.0.1). Sign in with
System **PostgreSQL**, Server **db**, and the user, password and database from `.env`. The `tokens` table lists every
token with its times.

## 6. Logs

`docker compose logs app` shows one JSON line per event. Check that the password does not appear anywhere: the app
prints `"database":"set (hidden)"`, never the address.
