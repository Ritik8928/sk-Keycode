FROM node:20-alpine
WORKDIR /app
COPY shared/package*.json ./shared/
RUN cd shared && npm install --production
COPY shared ./shared
COPY editor-service/package*.json ./editor-service/
RUN cd editor-service && npm install --production
COPY editor-service/src ./editor-service/src
WORKDIR /app/editor-service
EXPOSE 4003
CMD ["node", "src/index.js"]
