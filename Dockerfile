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

CMD ["node", "app.js"]
