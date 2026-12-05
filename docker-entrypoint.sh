#!/bin/sh
set -e
# SQLite vive en el volumen /app/data. db push crea la base si no existe y aplica cambios
# aditivos del esquema; si un cambio borrara datos, falla y el contenedor no arranca.
echo "[vehiculos] sincronizando esquema…"
node prisma-cli/node_modules/prisma/build/index.js db push --skip-generate --schema prisma/schema.prisma
exec "$@"
