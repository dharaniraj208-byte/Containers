# Measure, shrink and explain

The task asks you to shrink the image with a multi-stage build. Measure before and after, so the claim is a number.

## Sizes

```
docker image ls canteen-queue
```

Write both sizes in the **Image sizes** sheet; it works out the reduction. Newer Docker versions may show two sizes per
image (the space on disk, and the compressed download). Use the same column for both images and say which one.

## Where the size goes

```
docker history canteen-queue:first
docker history canteen-queue:dev
```

Each line is a layer and the command that made it. In the first image, the base layers are hundreds of megabytes, and
`COPY . .` and `npm install` add your folder and every package, dev tools included. In the good image, the base is
small and the only other large layer is `node_modules` for production (the `pg` package and little else).

Look inside a running container:

```
docker run --rm canteen-queue:dev ls -la /app
docker run --rm canteen-queue:dev whoami
```

The first should list only `node_modules`, `package.json`, `public` and `src`; the second should print `node`.

## Layer caching, measured

1. Change one line in `src/app.mjs` (a comment is enough).
2. Rebuild both images and time each build: `docker build -f Dockerfile.first -t canteen-queue:first .` and
   `docker build -t canteen-queue:dev .`.
3. The first reinstalls every package (its `COPY . .` changed); the good one reuses the `npm ci` layer and copies only
   `src` again. Write both times in the sheet.

## What smaller buys

- Faster pushes and pulls, so faster deploys (Task 4) and faster starts on a free host that sleeps.
- Fewer programs inside, so fewer known security holes to patch. If your Docker has Docker Scout,
  `docker scout quickview canteen-queue:first` and `docker scout quickview canteen-queue:dev` compare them.
- Less disk on every machine that runs it.

## Alpine or slim?

Alpine images are the smallest, and use a different C library (musl). For this app, which has no native add-ons, that
makes no difference. Apps with native packages sometimes need the Debian-based `-slim` image instead: still small, and
closer to the full image. Either is a good answer if you can say why.
