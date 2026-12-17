FROM node:20-alpine
WORKDIR /app
COPY shared/package*.json ./shared/
RUN cd shared && npm install --production
COPY shared ./shared
COPY chatbot-service/package*.json ./chatbot-service/
RUN cd chatbot-service && npm install --production
COPY chatbot-service/src ./chatbot-service/src
WORKDIR /app/chatbot-service
EXPOSE 4007
CMD ["node", "src/index.js"]
