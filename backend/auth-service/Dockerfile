FROM node:20-alpine
WORKDIR /app
COPY shared/package*.json ./shared/
RUN cd shared && npm install --production
COPY shared ./shared
COPY auth-service/package*.json ./auth-service/
RUN cd auth-service && npm install --production
COPY auth-service/src ./auth-service/src
WORKDIR /app/auth-service
EXPOSE 4001
CMD ["node", "src/index.js"]
