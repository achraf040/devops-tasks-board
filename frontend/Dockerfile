# ---- Étape 1 : build de l'application React (Vite) ----
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Vide par défaut : le frontend appelle "/api", relayé par nginx vers le backend
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ---- Étape 2 : service des fichiers statiques avec nginx ----
FROM nginx:1.27-alpine
# Le template est rendu au démarrage avec la variable BACKEND_URL (envsubst)
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
ENV BACKEND_URL=http://backend:3000
EXPOSE 80
