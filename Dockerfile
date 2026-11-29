FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache openssl
ENV DATABASE_URL=file:./prisma/dev.db
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
RUN npx prisma generate
COPY . .
RUN npx prisma migrate deploy && npx tsx prisma/seed.ts && npm run build
EXPOSE 3000
VOLUME ["/app/prisma"]
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start"]
