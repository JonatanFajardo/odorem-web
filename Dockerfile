# === Build del Angular ===
# Node 16: Angular 14 no soporta versiones más nuevas de Node.
FROM node:16-alpine AS build
WORKDIR /app
COPY package*.json ./
# --legacy-peer-deps: angular-crumbs@3 declara compatibilidad solo con Angular <7 y npm
# corta la instalación (en local se instaló igual, ignorando ese aviso).
RUN npm ci --legacy-peer-deps
COPY . ./
# Configuración "docker": usa src/environments/environment.docker.ts (API en localhost:5175)
RUN npm run build -- --configuration=docker

# === Servir con nginx ===
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/odorem-web /usr/share/nginx/html
EXPOSE 80
