# Dockerfile produksi & container untuk Backend (Express.js + Joi + Prisma ORM)
FROM node:22-slim

WORKDIR /app

ENV NODE_ENV=production \
    BE_HOST=0.0.0.0

# OpenSSL dibutuhkan oleh Prisma Engine di container Linux
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run prisma:generate

EXPOSE 4000

CMD ["npm", "run", "start"]
