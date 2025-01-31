FROM node:18.19-alpine as build
WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Build the app
COPY . .
RUN npm run build --production

# Production stage
FROM nginx:alpine
COPY --from=build /app/build /usr/share/nginx/html

# Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Add healthcheck
HEALTHCHECK --interval=30s --timeout=3s \
  CMD wget --quiet --tries=1 --spider http://localhost:80 || exit 1