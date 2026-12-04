# ---- Image de production du backend ----
FROM node:20-alpine

ENV NODE_ENV=production
WORKDIR /app

# Dépendances d'abord : la couche est réutilisée tant que package*.json ne change pas
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
COPY scripts ./scripts

# Ne pas tourner en root
USER node

EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "src/server.js"]
