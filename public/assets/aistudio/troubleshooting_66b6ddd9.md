# When it does not work

| What you see | What it means | What to do |
|---|---|---|
| `Cannot connect to the Docker daemon` (or `docker_engine` pipe not found on Windows) | Docker is not running | Start Docker Desktop and wait until it says it is running |
| `Bind for 0.0.0.0:8080 failed: port is already allocated` | Something else uses port 8080 (maybe `npm start` from Task 2) | Stop it, or publish another port: `"8081:8080"` |
| `npm ci` fails: package.json and package-lock.json are not in sync | You added `pg` to package.json but did not update the lock file | Run `npm install` on your computer, commit package-lock.json, build again |
| App log: `the database is not answering yet`, then `not starting: cannot reach the database` | The app started before Postgres was ready, or the address is wrong | Add `depends_on` with `condition: service_healthy`; check DATABASE_URL uses `@db:5432` |
| Postgres log: `password authentication failed for user` | `.env` changed after the volume was created. Postgres reads POSTGRES_PASSWORD only the first time | Put the old password back, or `docker compose down -v` to start again (deletes the data) |
| Postgres 18 stops with an error about data in `/var/lib/postgresql/data` and `pg_ctlcluster` | An old-style volume path from a guide written for version 17 | Mount the volume at `/var/lib/postgresql` (see `guides/compose.md`) |
| Tokens disappear after `docker compose down` | No named volume, or it is mounted at the wrong path | Same fix; `node tools/check-docker.mjs` points at the line |
| `required variable POSTGRES_PASSWORD is missing a value` | There is no `.env` next to compose.yaml, or the name is wrong | `cp .env.example .env` and fill it in |
| `exec format error` | The image was built for another processor (arm64 on amd64) | Build with `--platform linux/amd64` (see `guides/push-to-a-registry.md`) |
| `exec ./start.sh: no such file or directory` though the file exists | The script has Windows line endings (CRLF) | Keep `.gitattributes` (`*.sh text eol=lf`), then save the file with LF |
| `denied: permission_denied` or `unauthorized` when pushing to GHCR | Wrong token scope, or a capital letter in the image name | A classic token with write:packages; lower-case image names |
| The container is `unhealthy` | The HEALTHCHECK cannot reach `/healthz` | `docker inspect --format "{{json .State.Health}}" <name>` shows the last answers |
| `docker stop` takes 10 seconds | Node.js is not receiving SIGTERM | Exec-form CMD: `CMD ["node", "src/server.mjs"]` |

Still stuck? Copy the first error line (not the last) into the **Questions** sheet with what you tried. That is useful
evidence too.
