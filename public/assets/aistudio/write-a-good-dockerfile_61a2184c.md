# Write a good Dockerfile

## 1. The first try: Dockerfile.first

`Dockerfile.first` works, and is a good example of what not to ship. Build it, run it and measure it:

```
docker build -f Dockerfile.first -t canteen-queue:first .
docker image ls canteen-queue
docker run --rm -p 8080:8080 canteen-queue:first
```

Open http://localhost:8080: the queue works. Stop it with Ctrl+C, and notice how long that takes. Write the size in the
**Image sizes** sheet of `container-record.xlsx`. Then ask the checker what is wrong with it:

```
node tools/check-docker.mjs --dockerfile Dockerfile.first
```

| Problem | Why it matters |
|---|---|
| `FROM node:26` | The full image includes compilers and tools the app never uses: about 1 GB. Bigger images are slower to push, pull and start, and carry more software that can have security holes. |
| `COPY . .` before installing | Copies everything, including `node_modules` from your computer, `.git` and any `.env` file with real passwords. And every code change invalidates the install layer, so every build reinstalls every package. |
| `npm install` | May install newer versions than your lock file says, and installs the dev tools (ESLint) too. |
| No `USER` line | The app runs as root. If someone ever breaks into the app, they are root inside the container. |
| `CMD npm start` (shell form) | `docker stop` sends SIGTERM to a shell, not to Node, so the app never hears it and is killed after 10 seconds. |

## 2. The good one: fill in the TODOs in Dockerfile

Each part, and why.

**A pinned, small base image, declared once:**

```dockerfile
ARG NODE_IMAGE=node:26-alpine
```

Alpine Linux is about 8 MB; the Node.js 26 Alpine image is a small fraction of the full one. Pinning `26` means a
rebuild next month still gets Node.js 26.

**Stage 1 installs the packages:**

```dockerfile
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
```

Only the two package files are copied before the install. Docker reuses a layer while its inputs do not change, so after
the first build a change to `src/` does not reinstall anything. `npm ci` installs exactly what the lock file lists;
`--omit=dev` leaves ESLint out.

**Stage 2 is the image that runs. It starts again from the clean base and takes only what it needs:**

```dockerfile
FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY public ./public
```

No tests, no `.git`, no `.env`, no npm cache: the first stage is thrown away. That is what "multi-stage" buys you.

**The version, the user, the port:**

```dockerfile
ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION}
USER node
EXPOSE 8080
```

`APP_VERSION` is what `/healthz` reports; Task 4's pipeline passes the commit id in with `--build-arg`. The official
Node.js images already have a user called `node`, so `USER node` is all it takes to stop running as root. `EXPOSE` only
documents the port; `-p` or `ports:` is what publishes it.

**A health check Docker can run.** The Alpine image has no `curl`, but Node.js can make the request itself:

```dockerfile
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/healthz').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
```

**Start Node.js directly, in exec form (a JSON list):**

```dockerfile
CMD ["node", "src/server.mjs"]
```

Now Node.js itself receives SIGTERM, finishes the requests in progress, closes the database connections and exits:
`docker stop` takes about a second instead of ten.

## 3. The .dockerignore file

Docker sends the whole folder to the builder (the "build context") unless `.dockerignore` says otherwise. The starter
file has a TODO for the three lines that matter most:

| Line | Why |
|---|---|
| `node_modules` | Packages built for your computer, and large. The image installs its own. |
| `.git` | The whole history: big, and it may contain things you deleted for a reason. |
| `.env` (and `.env.*`, then `!.env.example`) | Real passwords. They must never reach an image. |

Good additions: `coverage`, `lcov.info`, `test`, `*.md`, `.github`, editor folders.

## 4. Build, check, run, stop

```
docker build -t canteen-queue:dev .
node tools/check-docker.mjs
docker image ls canteen-queue
docker run --rm --name cq -p 8080:8080 -e STAFF_KEY=practice-key-123 canteen-queue:dev
```

In a second terminal: `docker ps` shows `(health: starting)`, then `(healthy)` after about 30 seconds. `docker stop cq`
should return in about a second, and the log ends with a `stopping` line. Write the new size next to the first one.

`node tools/check-docker.mjs` checks the compose file too, so expect FAIL lines about Compose until you do
`guides/compose.md`.
