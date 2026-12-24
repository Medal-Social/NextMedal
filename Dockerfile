# --- Base image ---
FROM node:26-alpine AS base

# --- Dependencies stage ---
FROM base AS deps
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Install pnpm via corepack (keep in sync with packageManager in package.json).
# Node >= 25 no longer bundles corepack, so install a pinned version first.
RUN npm install -g corepack@0.37.0
RUN corepack enable && corepack prepare pnpm@12.29.0+sha512.deae9ae2928a517c74b622f46829a861265c024d8a26f0900d551a894f026951b8c3a8bfa09cccda152d354adae29fdea33667f67ad6b19c079450a5239a2871 --activate

# Copy only dependency files (pnpm-workspace.yaml holds overrides and allowBuilds)
COPY pnpm-lock.yaml pnpm-workspace.yaml ./

# Fetch dependencies (cached)
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm fetch

COPY package.json ./

# Install dependencies (including devDependencies for the build)
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --offline

# --- Build stage ---
FROM base AS builder
WORKDIR /app

# Install pnpm via corepack (keep in sync with packageManager in package.json).
# Node >= 25 no longer bundles corepack, so install a pinned version first.
RUN npm install -g corepack@0.37.0
RUN corepack enable && corepack prepare pnpm@12.29.0+sha512.deae9ae2928a517c74b622f46829a861265c024d8a26f0900d551a894f026951b8c3a8bfa09cccda152d354adae29fdea33667f67ad6b19c079450a5239a2871 --activate

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build arguments for environment variables
ARG NEXT_DEPLOYMENT_ID
ARG NEXT_PUBLIC_SANITY_PROJECT_ID
ARG NEXT_PUBLIC_SANITY_DATASET
ARG NEXT_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_UMAMI_SCRIPT_URL
ARG NEXT_PUBLIC_UMAMI_WEBSITE_ID
ARG NEXT_PUBLIC_APP_ENV

# Set environment variables for build stage
ENV NEXT_DEPLOYMENT_ID=$NEXT_DEPLOYMENT_ID \
    NEXT_PUBLIC_SANITY_PROJECT_ID=$NEXT_PUBLIC_SANITY_PROJECT_ID \
    NEXT_PUBLIC_SANITY_DATASET=$NEXT_PUBLIC_SANITY_DATASET \
    NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL \
    NEXT_PUBLIC_UMAMI_SCRIPT_URL=$NEXT_PUBLIC_UMAMI_SCRIPT_URL \
    NEXT_PUBLIC_UMAMI_WEBSITE_ID=$NEXT_PUBLIC_UMAMI_WEBSITE_ID \
    NEXT_PUBLIC_APP_ENV=$NEXT_PUBLIC_APP_ENV \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production

# Build the Next.js app. The Viewer token is not a build arg. docker-build.sh
# mounts it for this RUN when .env has it. The export does not survive this
# layer, and the runner stage below does not copy it.
RUN --mount=type=secret,id=SANITY_API_READ_TOKEN,required=false \
    --mount=type=cache,target=/app/.next/cache \
    if [ -f /run/secrets/SANITY_API_READ_TOKEN ]; then \
      export SANITY_API_READ_TOKEN="$(cat /run/secrets/SANITY_API_READ_TOKEN)"; \
    fi && \
    pnpm build

# --- Production image ---
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1

# Install curl for health checks
RUN apk add --no-cache curl

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Set the correct permission for prerender cache
RUN mkdir .next
RUN chown nextjs:nodejs .next

# Copy built assets from standalone output for minimum image size
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

# Expose port
EXPOSE 3000

# Health check for container orchestration
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD curl --fail --silent --head http://localhost:3000/api/health || exit 1

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Use server.js created by standalone output
CMD ["node", "server.js"]
