FROM node:22-bookworm-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
# Prisma ne publie pas de moteur 32 bits. Sur armv7, les migrations passent
# par le moteur statique arm64, exécuté avec QEMU.
ARG TARGETARCH
RUN if [ "$TARGETARCH" = "arm" ]; then \
      apt-get update \
      && apt-get install -y --no-install-recommends qemu-user-static curl gzip \
      && engine_hash="$(node -p "require('@prisma/engines-version/package.json').prisma.enginesVersion")" \
      && curl -fsSL -o /tmp/schema-engine.gz \
        "https://binaries.prisma.sh/all_commits/${engine_hash}/linux-static-arm64/schema-engine.gz" \
      && gunzip -c /tmp/schema-engine.gz > /opt/schema-engine-arm64 \
      && chmod 755 /opt/schema-engine-arm64 \
      && printf '%s\n' '#!/bin/sh' 'exec qemu-aarch64-static /opt/schema-engine-arm64 "$@"' > /usr/local/bin/schema-engine \
      && chmod 755 /usr/local/bin/schema-engine \
      && printf '%s\n' 'PRISMA_SCHEMA_ENGINE_BINARY=/usr/local/bin/schema-engine' > /etc/prisma-arm.env \
      && rm -rf /var/lib/apt/lists/* /tmp/schema-engine.gz \
    ; else \
      : > /etc/prisma-arm.env \
    ; fi
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL=postgresql://monitolove:monitolove@127.0.0.1:5432/monitolove
RUN set -a && . /etc/prisma-arm.env && set +a \
  && if [ "$TARGETARCH" = "arm" ]; then \
       npm install --no-save --no-package-lock @tailwindcss/postcss@4.3.3 postcss@8 \
       && printf '%s\n' 'const config = { plugins: { "@tailwindcss/postcss": {} } }; export default config;' > postcss.config.mjs \
       && npm run build -- --webpack \
     ; else \
       npm run build \
     ; fi

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/scripts/scheduler.mjs ./scripts/scheduler.mjs
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
