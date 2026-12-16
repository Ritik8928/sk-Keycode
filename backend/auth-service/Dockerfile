FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY prisma ./prisma
RUN npx prisma generate
COPY src ./src
EXPOSE 4001
CMD ["sh", "-c", "npx prisma db push && node prisma/seed.js && node src/index.js"]
