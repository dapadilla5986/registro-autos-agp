# Registro de Autos AGP — imagen para el servidor de agentes AGP (/opt/agentes/vehiculos)
# ---------- Dependencias ----------
FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --ignore-scripts && npx prisma generate
# CLI de Prisma con sus motores para sincronizar el esquema SQLite al arrancar
RUN mkdir -p /prisma-cli && cd /prisma-cli && npm init -y >/dev/null && npm i prisma@6.19.3 --no-audit --no-fund

# ---------- Build ----------
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_APP_NAME="Registro de Autos AGP" \
    NEXT_PUBLIC_COMPANY_NAME="AGP Representaciones"
RUN npx prisma generate && npx next build

# ---------- Runtime ----------
FROM node:22-alpine AS runner
WORKDIR /app
RUN apk add --no-cache openssl && addgroup -S app && adduser -S app -G app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3006 HOSTNAME=0.0.0.0 \
    DATABASE_URL=file:/app/data/registro.db
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma/schema.prisma ./prisma/schema.prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=deps /prisma-cli/node_modules ./prisma-cli/node_modules
# Plantillas oficiales: los exportadores las leen desde process.cwd()
COPY ["FORMATO CONTROL ASIGNACION DE VEHICULOS V1.00.xlsx", "FORMATO ENTREGA DE VEHICULOS V4.00.xlsx", "FORMATO CONTROL Y REVISION DE VEHICULOS V3.00.xlsx", "./"]
COPY docker-entrypoint.sh ./
RUN mkdir -p /app/data && chown -R app:app /app/data && chmod +x docker-entrypoint.sh
USER app
EXPOSE 3006
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:3006/api/health >/dev/null || exit 1
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "server.js"]
