FROM node:20-alpine
WORKDIR /app
COPY shared/package*.json ./shared/
RUN cd shared && npm install --production
COPY shared ./shared
COPY contact-service/package*.json ./contact-service/
RUN cd contact-service && npm install --production
COPY contact-service/src ./contact-service/src
WORKDIR /app/contact-service
EXPOSE 4006
CMD ["node", "src/index.js"]
