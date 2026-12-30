# Build stage: same Node version as .nvmrc
FROM node:22.12.0-alpine AS build
WORKDIR /app

# Vite embeds this value in the JS bundle; it is also the CSP connect-src origin.
ARG VITE_API_URL=http://localhost:8080
ENV VITE_API_URL=$VITE_API_URL

COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Render the nginx config, keeping only scheme://host[:port] of the API URL.
RUN origin=$(printf '%s' "$VITE_API_URL" | sed -E 's|^([A-Za-z][A-Za-z0-9+.-]*://[^/?#]+).*|\1|') \
    && sed "s|__API_ORIGIN__|$origin|g" nginx/default.conf.template > /app/default.conf

# Final stage: nginx serving the static build on port 80
FROM nginx:alpine
COPY --from=build /app/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
