FROM node:20-alpine
WORKDIR /app
COPY shared/package*.json ./shared/
RUN cd shared && npm install --production
COPY shared ./shared
COPY notes-service/package*.json ./notes-service/
RUN cd notes-service && npm install --production
COPY notes-service/src ./notes-service/src
WORKDIR /app/notes-service
EXPOSE 4002
CMD ["node", "src/index.js"]
