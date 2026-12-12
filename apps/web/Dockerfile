# syntax=docker/dockerfile:1
# TechnoKhan web (Next.js standalone) — build context is the repository root (pnpm workspace)

FROM node:22-alpine3.21 AS base
# Node 22 resolves AAAA first; on hosts with no IPv6 route every request stalls.
ENV NODE_OPTIONS=--dns-result-order=ipv4first
ARG ALPINE_MIRROR=dl-cdn.alpinelinux.org
RUN sed -i "s|dl-cdn.alpinelinux.org|${ALPINE_MIRROR}|g" /etc/apk/repositories \
  && apk add --no-cache libc6-compat \
  && npm install -g pnpm@10.11.0
WORKDIR /app

# ---------------------------------------------------------------------------
# Builder
# ---------------------------------------------------------------------------
FROM base AS builder

# NEXT_PUBLIC_* values are inlined at build time
ARG NEXT_PUBLIC_API_URL=http://localhost:5000
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ARG NEXT_PUBLIC_DEMO_MODE=false
ARG NEXT_PUBLIC_GA_MEASUREMENT_ID=
# Server-side (in-cluster) API origin — used for the /uploads proxy rewrite
ARG INTERNAL_API_URL=http://api:5000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_DEMO_MODE=$NEXT_PUBLIC_DEMO_MODE \
    NEXT_PUBLIC_GA_MEASUREMENT_ID=$NEXT_PUBLIC_GA_MEASUREMENT_ID \
    INTERNAL_API_URL=$INTERNAL_API_URL \
    NEXT_TELEMETRY_DISABLED=1

# Workspace manifests first (cached install layer); all workspace package.json
# files must exist for --frozen-lockfile to match pnpm-lock.yaml
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/web/package.json ./apps/web/
COPY apps/api/package.json ./apps/api/
RUN pnpm install --frozen-lockfile --filter web... --filter @technokhan/shared

# Sources
COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

ENV NEXT_STANDALONE=true
RUN pnpm --filter @technokhan/shared build
RUN pnpm --filter web build

# ---------------------------------------------------------------------------
# Runner: Next.js standalone output (server.js lives at apps/web/server.js)
# ---------------------------------------------------------------------------
FROM node:22-alpine3.21 AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NODE_OPTIONS=--dns-result-order=ipv4first \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/api/health', (res) => { process.exit(res.statusCode === 200 ? 0 : 1); }).on('error', () => process.exit(1))"

CMD ["node", "apps/web/server.js"]
