# Guitar collection app: static frontend + Notion API proxy (no npm dependencies).
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY package.json dev-server.js ./
COPY api ./api
COPY lib ./lib
COPY public ./public
USER node
EXPOSE 3000
CMD ["node", "dev-server.js"]
