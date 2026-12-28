FROM node:22-alpine AS builder
WORKDIR /app

ARG NPM_REGISTRY=https://mirror-npm.runflare.com
ENV npm_config_registry=${NPM_REGISTRY}

RUN npm install -g pnpm@9.15.4 --registry=${NPM_REGISTRY}

COPY package.json pnpm-lock.yaml* ./
RUN pnpm config set registry ${NPM_REGISTRY} && \
    if [ -f pnpm-lock.yaml ]; then \
      pnpm install --frozen-lockfile; \
    else \
      pnpm install --no-frozen-lockfile; \
    fi

COPY . .

ARG BACKEND_URL=http://backend:8000
ENV BACKEND_URL=$BACKEND_URL
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm build

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/next.config.ts ./next.config.ts

EXPOSE 3000
CMD ["./node_modules/.bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]