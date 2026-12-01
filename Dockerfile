FROM node:20-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY index.js ./index.js
COPY server.js ./server.js
COPY postgres.js ./postgres.js
COPY crypto.js ./crypto.js
COPY baileys-manager.js ./baileys-manager.js
COPY plugins.js ./plugins.js
COPY index.html ./index.html
COPY logo.svg ./logo.svg
COPY logo.png ./logo.png
EXPOSE 3000
CMD ["npm","start"]
