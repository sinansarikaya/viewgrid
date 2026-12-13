# Multi-stage build for ViewGrid Marketing Website
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install -g "$(node -p "require('./package.json').packageManager")" && pnpm install --frozen-lockfile

COPY scripts/generate-discovery.mjs scripts/generate-changelog.mjs ./scripts/
COPY website/ ./website/
RUN pnpm build:website

# Production Runtime Image (Nginx)
FROM nginx/nginx-unprivileged:1.30.8-alpine AS runner

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy static website build artifacts
COPY --from=builder /app/website/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://127.0.0.1:80/api/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
