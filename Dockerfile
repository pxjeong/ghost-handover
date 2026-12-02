FROM node:22.23.0-bookworm-slim
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
RUN useradd --system --uid 10001 --home-dir /nonexistent --shell /usr/sbin/nologin appuser \
    && mkdir -p /app/runtime/logs \
    && chown -R appuser:appuser /app/runtime
USER 10001
ENV NODE_ENV=production
CMD ["node", "src/main.js"]

