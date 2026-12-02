# Build the React client
FROM node:22-alpine AS client

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY client ./client
RUN npm run build

# Runtime: Express server plus the built client
FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY app.js headscale-api.js hash-password.js prefs-store.js ./
COPY middleware ./middleware
COPY routes ./routes
COPY --from=client /app/client/dist ./client/dist

RUN mkdir -p /app/data && chown node:node /app/data

EXPOSE 3000

USER node

# Healthy when the public session endpoint answers. It never calls Headscale,
# so a Headscale outage does not mark this container unhealthy.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/session', function(r) { process.exit(r.statusCode === 200 ? 0 : 1); }).on('error', function() { process.exit(1); });"

CMD ["node", "app.js"]
