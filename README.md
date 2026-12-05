# Sistema Agéntico de Gestión, Inspección y Asignación Vehicular · Grupo AGP

Sistema integral y multi-agente desarrollado bajo el marco de calidad **ISO 9001:2015** para los procesos de **Logística y Despachos**, **HSEQ** y **Gestión Humana** de Grupo AGP (AGP Representaciones S.A.S.).

Sustituye y automatiza digitalmente los formatos oficiales:
1. **`FORMATO CONTROL ASIGNACION DE VEHICULOS V1.00.xlsx`**: Bitácora diaria de asignación, recorridos y trazabilidad de novedades en 3 tiempos (*Inicio*, *Ruta*, *Fin*).
2. **`FORMATO ENTREGA DE VEHICULOS V4.00.xlsx`**: Protocolo formal de entrega/recepción física con escaneo QR, doble verificación (*Entrega/Recibe*) de Documentos, Chips, Elementos mínimos y marcado 2D de condiciones de carrocería (`R`, `G`, `A`, `T`, `M`, `PS`, `O`) sobre 5 tipologías de vehículos.

---

## 🤖 El Equipo de Agentes IA

| Agente | Responsabilidad Principal | Impacto Operativo |
|---|---|---|
| **1. VehicleProfileAgent** | Perfilador instantáneo por código QR fijado en parabrisas. | Carga la ficha técnica del vehículo, asocia su silueta 2D y valida que el conductor cuente con licencia y autorización HSEQ. |
| **2. DamageVisionAgent** | IA de visión multimodal para odómetro y carrocería. | Realiza OCR y control de coherencia en odómetro; estampa y clasifica daños (`R`, `G`, `A`, etc.) distinguiendo afectaciones nuevas vs. preexistentes. |
| **3. TripDispatchAgent** | Coordinador operativo de recorridos. | Autoriza salidas de patio, controla tiempos reales, clasifica novedades en los 3 momentos ISO y valida que una novedad de riesgo aborte la salida. |
| **4. HseqSentinelAgent** | Centinela proactivo de seguridad y cumplimiento. | Audita la flota continuamente. Si falta un elemento crítico (extintor descargado, SOAT vencido, botiquín o daño grave), **bloquea el vehículo** y genera una orden de trabajo compatible con **MantoIA**. |
| **5. IsoComplianceAgent** | Motor documental de auditoría de calidad. | Genera e inyecta los datos reales directamente en los archivos Excel oficiales originales (`V1.00` y `V4.00`), conservando historia, estilos y diagramas. |
| **6. CoordinatorAgent** | Orquestador multi-agente. | Conecta las entradas de patio con el swarm de agentes y publica métricas en tiempo real. |

---

## 🚀 Inicio Rápido

### Requisitos
- Node.js 18+ (recomendado Node 20+)
- npm 9+

### Instalación y Puesta en Marcha

```bash
# 1. Instalar dependencias
npm install

# 2. Sincronizar base de datos SQLite y sembrar datos de prueba
npm run prisma:push
npm run prisma:seed

# 3. Arrancar servidor en modo desarrollo (puerto 3006)
npm run dev
```

Abre tu navegador en: **`http://localhost:3006`**

---

## 🚗 Las 5 Tipologías de Flota Soportadas

1. **Automóvil Sedán** (Ej: Chevrolet Onix `WLM-452` · QR: `AGP-VEH-WLM452`)
2. **Furgoneta Utilitaria Kangoo** (Ej: Renault Kangoo Maxi `FRZ-891` · QR: `AGP-VEH-FRZ891`)
3. **Camioneta Platón** (Ej: Nissan Frontier `THL-304` · QR: `AGP-VEH-THL304`)
4. **Camión Furgón Cerrado** (Ej: Chevrolet NHR `SZO-715` · QR: `AGP-VEH-SZO715`)
5. **Camión Carpa / Estacas** (Ej: Foton Aumark `UYN-928` · QR: `AGP-VEH-UYN928`)

---

## 🛠️ Comandos de Agentes CLI

Puedes ejecutar auditorías independientes de los agentes desde la terminal:

```bash
# Ejecutar auditoría de flota con el Agente Centinela HSEQ
npm run agent:centinela

# Ejecutar el orquestador general
npm run agent:coordinator

# Inspeccionar base de datos con interfaz gráfica
npm run prisma:studio
```

---

## 🔗 Integración con el Ecosistema AGP

- **MantoIA**: Al detectar un daño grave o elemento faltante en la inspección, el `HseqSentinelAgent` emite un ticket estructurado de mantenimiento correctivo/preventivo.
- **Gestión Documental**: Los reportes generados por `IsoComplianceAgent` quedan certificados con fecha y sellos de trazabilidad digital para auditorías de calidad ICONTEC / ISO 9001.


---

## Producción

Publicado en **https://vehiculos.agptrcompanies.com** (servidor de agentes AGP, alias SSH `agpserver`, carpeta `/opt/agentes/vehiculos`, contenedor `vehiculos-agp`). Caddy pide usuario y clave (`/opt/agentes/vehiculos/ACCESO.txt` en el servidor).

- Publicar cambios: `./deploy/deploy.sh` (no sube `.env`, `node_modules` ni la base local).
- La base SQLite vive en el volumen Docker `vehiculos_datos`.
- **Respaldo diario** a las 03:15 (cron del usuario `deploy`): `/opt/backups/vehiculos/respaldo.sh` hace `sqlite3 .backup` desde un contenedor alpine, comprime y conserva 30 días. Registro en `/opt/backups/vehiculos/respaldo.log`. Restaurar: `gunzip -k archivo.db.gz` y copiarlo como `registro.db` dentro del volumen con el contenedor detenido.
- **Entrada pública**: `https://vehiculos.agptrcompanies.com/` redirige a `/entrada` (página estática en `public/entrada`, sin clave). La app vive en `/tablero` y todo lo demás pide la clave de Caddy (`deploy/vehiculos.caddy`; `deploy.sh` conserva el hash que ya está en el servidor). Fuentes, prompts y escenas originales en `landing-src/` (no se suben); costos en `COSTOS.md`.
- La interfaz usa el mismo lenguaje visual que Actas de Reunión: tema oscuro, menú lateral de vidrio (`public/vendor/glass-sidebar.css`), tokens en `src/app/globals.css`; las páginas de impresión (acta, QR) siguen claras.

### Pendiente antes de operar con datos reales
- Cargar la flota y los conductores reales (el seed trae placas y NIT de prueba) y confirmar la razón social y NIT del propietario.
- Definir acceso por persona o rol (hoy es una clave compartida en Caddy; el audit log no registra quién operó).
- Fotos de odómetro y daños: el esquema las contempla pero no se suben; si se activan, van a un volumen de archivos.
- `MANTOIA_API_URL` y `.env` en el servidor si se quiere la integración con MantoIA.
