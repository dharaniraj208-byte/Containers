# Example write-up: Hostel Laundry Slots (Flask)

> **Example only.** The Docker section of a different project in another language (Python and Flask), to show the level
> expected. Its files are in `examples/flask-laundry/`. Write your own; do not copy these sentences or numbers.

## Run it with Docker

```
cp .env.example .env        # then change every value
docker compose up --build
```

Open http://localhost:8000. Bookings live in Postgres 17, in the `laundry-data` volume (mounted at
`/var/lib/postgresql/data`, the right path for version 17).

## The image

| | Size | Notes |
|---|---|---|
| First try (`python:3.13`, one stage, `COPY . .`) | 1.09 GB | Ran as root; copied `.venv` and `.env` into the image |
| Final (`python:3.13-slim`, two stages) | 148 MB | 86% smaller: slim base, packages built in a virtual environment in stage 1, only `laundry/` copied |

A code change now rebuilds in 3 seconds instead of 41, because `requirements.txt` is copied and installed before the
code. The container runs as a user with id 10001, and `docker stop` returns in under a second because gunicorn is
started in exec form.

## What went wrong on the way

The first `docker compose up` printed `could not translate host name "localhost"`: inside Compose the database is
`db`, not `localhost`. Then bookings vanished after `docker compose down`, because I had mounted the volume at
`/var/lib/postgresql`, which is the path for Postgres 18, while this project uses 17. Fixing the path and running
`down -v` once to start clean solved it.

## Published

`ghcr.io/example-student/laundry-slots:0.3.0`, public, linked to the repository by the
`org.opencontainers.image.source` label, and pulled again after signing out to prove anyone can use it.
