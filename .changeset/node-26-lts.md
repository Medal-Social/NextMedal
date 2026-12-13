---
"@medalsocial/nextmedal": minor
---

Move to Node 26 LTS. `.nvmrc` pins 26.15.0, `engines.node` is now `>=26.13.0 <27`, CI and deploy workflows read the version from `.nvmrc`, and the Docker image is built on `node:26-alpine`. Node 26 no longer bundles Corepack, so the Dockerfile installs a pinned `corepack@0.37.0` before activating the hash-pinned pnpm 12.29.0. Adopters on Node 24 need to upgrade.
