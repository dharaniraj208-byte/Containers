# Docker in plain words

- An **image** is a packed, read-only copy of everything the app needs: the basic files of an operating system, Node.js,
  the packages and your code. It is built from a **Dockerfile**.
- A **container** is an image that is running: a process with its own files, network and settings. Delete a container
  and its changes go with it, unless they were kept in a **volume**.
- A **registry** stores images: Docker Hub, or GitHub Container Registry (`ghcr.io`). `docker push` uploads an image;
  `docker pull` downloads it.
- **Compose** starts several containers together from one file, `compose.yaml`: here, the app and its database.

The point: the same image runs on your laptop, in CI and on the host in Task 4. "It works on my computer" becomes "it
works in this image", which is something you can hand to someone else.

## Install

- **Windows 10 or 11, and macOS:** Docker Desktop, from docs.docker.com. It is free for personal use and education
  (larger companies need a paid plan; check the licence terms if you use it at work). On Windows it runs on WSL 2, which
  the installer sets up.
- **Linux:** Docker Engine and the Compose plugin, from docs.docker.com or your distribution.

Then check:

```
docker version
docker compose version
docker run --rm hello-world
```

Images need disk space: the first build of `Dockerfile.first` downloads about 1 GB. `docker system df` shows what
Docker uses, and `docker image prune` removes images nothing uses any more.

## The commands you will use

| Command | What it does |
|---|---|
| `docker build -t canteen-queue:dev .` | Builds an image from `./Dockerfile` and names it `canteen-queue` with the tag `dev`. |
| `docker image ls canteen-queue` | Lists those images, with their sizes. |
| `docker run --rm -p 8080:8080 -e STAFF_KEY=practice-key-123 canteen-queue:dev` | Runs it. `--rm` deletes the container when it stops; `-p` connects a port; `-e` sets a setting. |
| `docker ps` | Running containers, with their health. |
| `docker logs -f <name>` | Follows a container's log. Ctrl+C stops following, not the container. |
| `docker exec -it <name> sh` | Opens a shell inside a running container (Alpine images have `sh`, not `bash`). |
| `docker stop <name>` | Sends SIGTERM, waits up to 10 seconds, then kills it. |
| `docker compose up --build` | Builds and starts everything in `compose.yaml`. Add `-d` to get your terminal back. |
| `docker compose ps` and `docker compose logs -f app` | Status of each service, and one service's log. |
| `docker compose down` | Stops and removes the containers. Volumes, and so the data, stay. |
| `docker compose down -v` | The same, and deletes the volumes: **every token is gone**. |

## Ports in one sentence

The app listens on port 8080 *inside* its container; `-p 8080:8080` (or `ports: - "8080:8080"` in Compose) connects
port 8080 of your computer to it. `"8081:8080"` would put it on your port 8081 instead. Inside a container the app must
listen on every address (`HOST=0.0.0.0`), or nothing outside the container can reach it; the Dockerfile sets that.
