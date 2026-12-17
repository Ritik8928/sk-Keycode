FROM node:20-alpine
WORKDIR /app
COPY shared/package*.json ./shared/
RUN cd shared && npm install --production
COPY shared ./shared
COPY progress-service/package*.json ./progress-service/
RUN cd progress-service && npm install --production
COPY progress-service/src ./progress-service/src
WORKDIR /app/progress-service
EXPOSE 4004
CMD ["node", "src/index.js"]
