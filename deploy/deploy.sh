#!/usr/bin/env bash
# Publica Registro de Autos en https://vehiculos.agptrcompanies.com (servidor AGP, alias SSH agpserver).
# No sube .env, node_modules, .next ni la base local: la base de producción vive en el volumen vehiculos_datos.
# El sitio de Caddy (/opt/agentes/proxy/sites/vehiculos.caddy) tiene la clave de acceso y solo existe en el servidor.
set -euo pipefail
cd "$(dirname "$0")/.."
DEST=/opt/agentes/vehiculos
ssh agpserver "mkdir -p $DEST/src"
rsync -az --delete \
  --exclude=node_modules --exclude=.next --exclude=.git --exclude=.env --exclude=".env.*" \
  --exclude="prisma/*.db" --exclude="prisma/*.db-journal" --exclude="prisma/*.bak*" \
  --exclude=deploy --exclude=landing-src --exclude=.DS_Store --exclude="*.log" --exclude=tsconfig.tsbuildinfo \
  ./ "agpserver:$DEST/src/"
rsync -az deploy/compose.yaml "agpserver:$DEST/compose.yaml"
# Sitio de Caddy: se reescribe conservando el hash de la clave que ya está en el servidor
rsync -az deploy/vehiculos.caddy "agpserver:$DEST/vehiculos.caddy.plantilla"
ssh agpserver "set -e; cd $DEST; S=/opt/agentes/proxy/sites/vehiculos.caddy; H=\$(grep -oE '\\\$2[aby]\\\$[^ ]+' \$S | head -1); [ -n \"\$H\" ] || { echo 'sin hash en el sitio actual'; exit 1; }; \
  sed \"s#__HASH__#\$H#\" vehiculos.caddy.plantilla > vehiculos.caddy.nuevo && cp vehiculos.caddy.nuevo \$S && \
  docker exec -w /etc/caddy caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null && \
  docker exec -w /etc/caddy caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile && echo 'caddy ok'"
# Respaldo del SQLite antes de reconstruir: al arrancar, prisma db push puede rehacer tablas
ssh agpserver "[ -x /opt/backups/vehiculos/respaldo.sh ] && /opt/backups/vehiculos/respaldo.sh && echo 'respaldo previo ok' || { echo 'no se pudo respaldar: despliegue detenido'; exit 1; }"
ssh agpserver "cd $DEST && docker compose build -q app && docker compose up -d app && \
  for i in \$(seq 1 40); do docker exec vehiculos-agp wget -qO- http://127.0.0.1:3006/api/health >/dev/null 2>&1 && echo 'app 200' && exit 0; sleep 2; done; \
  echo 'la app no respondió'; docker logs --tail 40 vehiculos-agp; exit 1"
# Cada 6 horas (idempotente, no duplica alertas; así no depende de la zona horaria del servidor): el centinela revisa vencimientos de SOAT, tecnomecánica, gases y póliza
# y bloquea los vehículos con documentos vencidos. Idempotente: reemplaza la línea si ya existe.
ssh agpserver "( crontab -l 2>/dev/null | grep -v 'centinela/vencimientos'; \
  echo \"0 */6 * * * docker exec vehiculos-agp wget -qO- --post-data='' http://127.0.0.1:3006/api/agentes/centinela/vencimientos >> /opt/agentes/vehiculos/vencimientos.log 2>&1\" ) | crontab - && echo 'cron vencimientos ok'"
curl -s -o /dev/null -w "https://vehiculos.agptrcompanies.com/entrada/ %{http_code} (200 = entrada pública)\n" https://vehiculos.agptrcompanies.com/entrada/
curl -s -o /dev/null -w "https://vehiculos.agptrcompanies.com/tablero %{http_code} (401 = pide clave, correcto)\n" https://vehiculos.agptrcompanies.com/tablero
