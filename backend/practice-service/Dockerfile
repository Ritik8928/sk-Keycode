FROM node:20-alpine
WORKDIR /app
COPY shared/package*.json ./shared/
RUN cd shared && npm install --production
COPY shared ./shared
COPY practice-service/package*.json ./practice-service/
RUN cd practice-service && npm install --production && npm install --no-save skulpt
COPY practice-service/src ./practice-service/src
WORKDIR /app/practice-service
EXPOSE 4005
CMD ["node", "src/index.js"]
