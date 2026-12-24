# One image holding the API and the website it serves.
FROM node:22-slim AS client
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
# These are built into the website, so they must be given when the image is built.
ARG VITE_CLERK_PUBLISHABLE_KEY
ARG VITE_SUPPORT_EMAIL
RUN test -n "$VITE_CLERK_PUBLISHABLE_KEY" || (echo "Pass --build-arg VITE_CLERK_PUBLISHABLE_KEY=pk_..." && exit 1)
RUN npm run build

FROM node:22-slim
ENV NODE_ENV=production CLIENT_DIST=/app/client/dist
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY --from=client /app/client/dist /app/client/dist
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD ["node", "-e", "fetch(`http://localhost:${process.env.PORT ?? 4000}/api/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "src/index.js"]
