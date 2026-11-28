# Dockerfile development untuk Frontend (React + Tailwind CSS)
FROM node:22-alpine

WORKDIR /app

# Salin manifest dependensi terlebih dahulu agar layer cache Docker optimal
COPY package*.json ./
RUN if [ -f package.json ]; then npm install; fi

COPY . .

EXPOSE 5173

# Pastikan script `dev` di frontend/package.json meneruskan flag `--host 0.0.0.0` (mis. `vite --host 0.0.0.0`)
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
