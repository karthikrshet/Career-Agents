# The web app. Build from the repository root: docker build -t career-agents .
FROM node:22-alpine AS build
WORKDIR /app
COPY apps/web/package.json apps/web/package-lock.json apps/web/prisma.config.ts apps/web/
COPY apps/web/prisma apps/web/prisma
RUN npm --prefix apps/web ci
COPY . .
ENV BUILD_STANDALONE=true NEXT_TELEMETRY_DISABLED=1
RUN npm --prefix apps/web run build

# Creates or updates the database tables, then stops. See docker-compose.yml.
FROM build AS migrate
WORKDIR /app/apps/web
CMD ["npx", "prisma", "db", "push"]

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static apps/web/.next/static
COPY --from=build --chown=node:node /app/apps/web/public apps/web/public
USER node
WORKDIR /app/apps/web
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:3000/api/system/health || exit 1
CMD ["node", "server.js"]
