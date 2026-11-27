FROM node:20-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY index.js ./index.js
COPY src ./src
COPY public ./public
EXPOSE 3000
CMD ["npm", "start"]
