FROM node:22-alpine

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml* ./

RUN pnpm install --frozen-lockfile=false

COPY . .

# Ensure the data directory exists for SQLite
RUN mkdir -p /data

EXPOSE 3000

ENV DATABASE_URL=/data/polymarket.db

CMD ["pnpm", "dev", "--hostname", "0.0.0.0"]
