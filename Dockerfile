# PMaker: juego + servidor de salas en una sola imagen.
#   docker build -t pmaker .
#   docker run -d -p 8000:8000 --restart unless-stopped --name pmaker pmaker
FROM node:22-alpine

ENV NODE_ENV=production PORT=8000
WORKDIR /app

# Primero sólo las dependencias, así cambiar el juego no reinstala ws
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Sólo lo que el servidor sirve (las pruebas y node_modules locales quedan fuera, ver .dockerignore)
COPY server.js index.html style.css manifest.webmanifest sw.js ./
COPY src ./src
COPY icons ./icons

USER node
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
