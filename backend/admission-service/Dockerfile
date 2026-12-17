FROM node:20-alpine
WORKDIR /app
COPY shared/package*.json ./shared/
RUN cd shared && npm install --production
COPY shared ./shared
COPY admission-service/package*.json ./admission-service/
RUN cd admission-service && npm install --production
COPY admission-service/src ./admission-service/src
WORKDIR /app/admission-service
EXPOSE 4008
CMD ["node", "src/index.js"]
