FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
# Owned by the runtime user, so a checkout with private file permissions still works.
COPY --chown=node:node server server
COPY --chown=node:node shared shared
COPY --chown=node:node scripts scripts
COPY --chown=node:node data data
COPY --chown=node:node public/terms public/terms
COPY --chown=node:node --from=build /app/dist dist
USER node
EXPOSE 3000
# The workbook in the image is the source of truth, so sync it before serving. Re-imports are no-ops.
CMD ["sh", "-c", "node scripts/import.ts && exec node server/index.ts"]
