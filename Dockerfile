# Morblox — образ для бесплатного хостинга (Render / Fly.io / Railway / Koyeb)
# Node.js без зависимостей: ставим только сам Node.
FROM node:20-alpine

ENV NODE_ENV=production
ENV PORT=8080

WORKDIR /app

# проект целиком (сервер + статика + ассеты)
COPY . .

# база аккаунтов: на хостинге с постоянным диском примонтируй его в /data
# и задай MORBLOX_DATA=/data/db.json
ENV MORBLOX_DATA=/data/db.json
RUN mkdir -p /data

EXPOSE 8080

CMD ["node", "server/index.js", "--port", "8080", "--bind", "0.0.0.0"]
