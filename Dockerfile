FROM node:22-slim
WORKDIR /app
COPY . .
ENV NODE_ENV=production DATA_DIR=/data
EXPOSE 3000
# Hosts mount the data disk as root, so fix its owner at start and then run the shop as the unprivileged user.
CMD ["sh", "-c", "D=\"${RAILWAY_VOLUME_MOUNT_PATH:-$DATA_DIR}\"; mkdir -p \"$D\" && chown -R node:node \"$D\" && exec setpriv --reuid=node --regid=node --init-groups node --disable-warning=ExperimentalWarning server.js"]
