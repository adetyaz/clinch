# Clinch API. Built from the repo root (see /railway.json), so paths start with api/.
FROM node:22-slim

RUN npm install -g pnpm@11.17.0

WORKDIR /srv/api
COPY api/package.json api/pnpm-lock.yaml api/pnpm-workspace.yaml ./
RUN CI=true pnpm install --frozen-lockfile --prod

COPY api/src ./src
COPY api/tsconfig.json ./

# Railway sets PORT; the API reads it.
CMD ["pnpm", "start"]
