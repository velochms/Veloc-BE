# ---------- build ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY scripts ./scripts
COPY src ./src
RUN npm run build && npm prune --omit=dev

# ---------- runtime ----------
FROM node:22-alpine
ENV NODE_ENV=production PORT=4000
WORKDIR /app
RUN apk add --no-cache tini && mkdir -p storage && chown node:node storage
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:4000/health || exit 1
# Apply pending migrations, then start. Migrations take an advisory lock, so several replicas can start at once.
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["sh", "-c", "node dist/database/cli/migrate.js && node dist/server.js"]
