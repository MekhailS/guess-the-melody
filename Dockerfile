FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run typecheck && npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=4747 DATA_DIR=/app/data
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY src/shared ./src/shared
COPY src/server ./src/server
EXPOSE 4747
CMD ["node", "src/server/index.ts"]
