# Step 1: build the client. This needs the development tools.
FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Step 2: keep only what the running server needs.
FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY shared ./shared
COPY server ./server
COPY client/index.html client/style.css ./client/
COPY client/fonts ./client/fonts
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "server/main.ts"]
