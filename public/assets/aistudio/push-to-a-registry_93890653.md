# Push the image to a registry

A registry makes your image available to any machine: Task 4's host pulls it from there. Pick one.

## A. GitHub Container Registry (recommended: same account as your repository)

1. **A token for the command line.** GitHub > Settings > Developer settings > Personal access tokens >
   **Tokens (classic)** > Generate new token (classic). Note: `canteen-queue push`. Expiration: 30 days. Scope:
   **write:packages** (it includes reading). Copy the token into your password manager, nowhere else.
2. **Sign in** (paste the token when it asks for the password; never put it in the command itself):

   ```
   docker login ghcr.io -u YOUR-GITHUB-NAME
   ```
3. **Build with a link to your repository, and a version tag.** Image names on GHCR must be **lower case**, even if
   your GitHub name has capitals:

   ```
   docker build --label "org.opencontainers.image.source=https://github.com/YOUR-GITHUB-NAME/canteen-queue" -t ghcr.io/your-github-name/canteen-queue:0.3.0 .
   docker push ghcr.io/your-github-name/canteen-queue:0.3.0
   ```

   The label connects the package to your repository, so it shows on the repository's page.
4. **Make it public.** New packages are private. Your profile > **Packages** > canteen-queue > **Package settings** >
   Danger Zone > **Change visibility** > Public. (Task 4's host needs to pull it without a password.)
5. **Prove it works for anyone:**

   ```
   docker logout ghcr.io
   docker image rm ghcr.io/your-github-name/canteen-queue:0.3.0
   docker run --rm -p 8080:8080 -e STAFF_KEY=practice-key-123 ghcr.io/your-github-name/canteen-queue:0.3.0
   ```

   Docker downloads it again, without signing in, and it runs.

## B. Docker Hub

1. Create a free account at hub.docker.com, then `docker login` (it signs you in through the browser).
2. Tag and push:

   ```
   docker tag canteen-queue:dev YOUR-DOCKER-NAME/canteen-queue:0.3.0
   docker push YOUR-DOCKER-NAME/canteen-queue:0.3.0
   ```
3. New repositories on Docker Hub are public unless you choose otherwise. Check the page, then do step 5 above with
   your Docker Hub name.

## Apple Silicon (M1 to M4) Macs

Your Mac builds `linux/arm64` images; most hosts run `linux/amd64`, where an arm64 image fails with `exec format error`.
Build and push for amd64 in one go:

```
docker buildx build --platform linux/amd64 -t ghcr.io/your-github-name/canteen-queue:0.3.0 --push .
```

Task 4's pipeline builds on GitHub's amd64 runners, so this matters only for pushes from your Mac.

## Tidy up

`docker logout ghcr.io`. When the task has been reviewed, delete the token (Settings > Developer settings). The
package can stay: Task 4 replaces this manual push with the pipeline.
