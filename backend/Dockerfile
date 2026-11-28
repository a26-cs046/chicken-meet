# Dockerfile development untuk Backend (Express.js + Joi + Prisma ORM)
FROM node:22-slim

WORKDIR /app

# OpenSSL dibutuhkan oleh Prisma Engine di container Linux
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN if [ -f package.json ]; then npm install; fi

COPY . .

EXPOSE 4000

CMD ["npm", "run", "dev"]
