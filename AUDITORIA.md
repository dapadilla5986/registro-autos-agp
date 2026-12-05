# Auditoría · Registro de autos (Grupo AGP)

Fecha: 2026-11-26 · Alcance: código del repositorio, los tres formatos oficiales (V1.00, V3.00, V4.00), la base local y el despliegue en vehiculos.agptrcompanies.com.

Cada hallazgo lleva un estado:
- **Corregido**: ya está arreglado en el código local, pendiente de publicar.
- **Decisión**: necesita una definición o un dato de AGP.
- **Pendiente**: identificado, sin resolver todavía.

## Resumen

La app funciona y la interfaz está bien resuelta, pero todavía no sirve como evidencia ISO:

1. **No se sabe quién hizo cada cosa.** Todos entran con la misma clave y el nombre del responsable lo escribe el navegador.
2. **Se podía certificar sin inspeccionar.** Los ítems sin marcar contaban como OK y había un botón que dibujaba la firma a partir del nombre.
3. **El kilometraje podía bajar** en la entrega, en el despacho y en la llegada sin que nada lo frenara.
4. **Los vencimientos no se vigilan solos.** Nada revisa el SOAT ni la tecnomecánica a diario. En la base local, el SOAT de SZO-715 vence el 28/11.
5. **Los datos son de prueba.** Placas, NIT y entidades aseguradoras son ficticios y saldrían tal cual en los Excel oficiales.
6. **Los «agentes» son reglas fijas**, no IA. La interfaz prometía visión computacional, OCR y WhatsApp, y no los tiene. La conexión con MantoIA simulaba las órdenes y aun así las registraba como «sincronizadas».

## 1. Identidad y control de acceso

| Sev. | Hallazgo | Dónde | Estado |
|---|---|---|---|
| Crítico | Una sola clave compartida y el actor viene del cliente («Jefe HSEQ» fijo) | `centinela/index.ts:197`, `revision/index.ts:220,414` | Corregido en parte: la app lee el usuario de Caddy (`X-Remote-User`). **Decisión:** crear un usuario por persona |
| Alto | Cualquiera puede desbloquear un vehículo y se cierran todas sus alertas | `api/agentes/centinela/desbloquear` | Corregido en parte: ya no cierra las alertas de revisión ni de vencimiento. **Decisión:** limitar el desbloqueo al rol HSEQ |
| Alto | El chat asignaba el viaje al primer conductor si no reconocía el nombre | `conversacional/index.ts:107` | Corregido |

## 2. Integridad de datos

| Sev. | Hallazgo | Dónde | Estado |
|---|---|---|---|
| Alto | Ninguna ruta validaba con zod; JSON roto daba 500 | `src/app/api/**` | Corregido |
| Alto | Entrega, daños y kilometraje se guardaban sin transacción | `coordinator.ts:60-153` | Corregido |
| Alto | Entrega con km menor al actual se guardaba igual | `coordinator.ts`, `vision/index.ts:88` | Corregido: se rechaza |
| Alto | Doble despacho del mismo vehículo o conductor; km de salida sin validar | `despacho/index.ts:118` | Corregido |
| Alto | Se podía cerrar dos veces un recorrido y con km final menor | `despacho/index.ts:190` | Corregido |
| Alto | Corregir la revisión del mes borraba ítems y alertas (evidencia ISO) | `revision/index.ts:322` | Corregido: las alertas se archivan |
| Medio | Borrar un vehículo arrastraba todo su historial (cascada) | `schema.prisma` | Corregido: `Restrict` |
| Medio | Faltaban índices en claves foráneas | `schema.prisma` | Corregido |
| Medio | `GET /api/entregas` devolvía las firmas en cada fila | `api/entregas` | Corregido |

## 3. Reglas de negocio e ISO 9001

| Sev. | Hallazgo | Estado |
|---|---|---|
| Crítico | Ítems sin marcar se guardaban como OK, en la entrega y en la revisión | Corregido: hay que contestar cada ítem, con un botón «Todo OK» por sección |
| Crítico | «Generar rúbrica automática» y certificar sin firmas | Corregido: se quitó y ambas firmas son obligatorias |
| Alto | Vencimientos de SOAT, tecnomecánica y póliza solo se calculan al abrir pantallas | Corregido: tarea cada 6 horas que bloquea lo vencido (SOAT, tecnomecánica, gases y póliza) y lista lo que vence en 30 días. El desbloqueo se niega mientras siga un documento vencido. **Decisión:** ¿la póliza todo riesgo vencida debe bloquear el vehículo? |
| Alto | El detalle de botiquín y caja de herramientas sigue viniendo marcado como «conforme» | Pendiente |
| Alto | Licencia del conductor vencida no impedía el despacho | Corregido. **Decisión:** cargar cédula, licencia, categoría y vigencia de los 19 conductores |
| Alto | Novedad en ruta o al final nunca bloqueaba (regla 1.4 del instructivo) | Corregido |
| Medio | Palabras de riesgo ingenuas («frenos ok» bloqueaba, «sin luces» pasaba) | Corregido en parte: ya reconoce negaciones como «frenos ok» o «sin fuga», pero sigue siendo por palabras clave |
| Medio | Siempre `ENTREGA`, nunca `RECEPCION` | Corregido: selector en el formulario |
| Medio | Revisión mensual vencida no alerta ni restringe | Pendiente. **Decisión:** ¿debe bloquear el despacho? |
| Medio | Pico y placa sin lógica | Pendiente. **Decisión:** ciudades y reglas que aplican |
| Medio | Fecha del evento fija en «ahora»: no se puede registrar algo ya ocurrido | Pendiente |

## 4. Formatos oficiales (exportación Excel)

| Formato | Falta | Estado |
|---|---|---|
| V4.00 Entrega | Fila 3 (combustible y tipo de energía), daños sobre las vistas (filas 27-36), firmas y detalle de botiquín y caja | Pendiente |
| V1.00 Asignación | Exporta los últimos 100 recorridos sin filtro de fechas ni placa; la salida no enviaba km inicial | Corregido en parte: ya se envía el km inicial. El filtro sigue pendiente |
| V3.00 Revisión | Firma del revisor; historial de cambios del año por ítem; «Gasolina» sale como «Otro» | Pendiente |

## 5. Integraciones y agentes

| Hallazgo | Estado |
|---|---|
| MantoIA: el código no llamaba a MantoIA, inventaba un código `OT-xxxx` y registraba «sincronizado» | Corregido: si no está configurada responde «no configurada» y no deja evidencia falsa; si lo está, llama de verdad. **Decisión:** URL y clave de la API de MantoIA |
| Código de OT cambiaba en cada consulta | Corregido: sale del id de la alerta |
| Centinela no corría programado en producción | Corregido: cron cada 6 horas en `deploy.sh` |
| «Visión», «OCR», «IA», «WhatsApp» prometidos en la interfaz | Corregido: textos honestos. **Decisión:** si se quiere IA real (leer el odómetro en la foto, chat con modelo), es un proyecto aparte |
| Escáner QR simulado (lista de placas) | Corregido: cámara trasera real con lista manual de respaldo |

## 6. Interfaz y uso en el patio

| Hallazgo | Estado |
|---|---|
| Si se cae la conexión o se recarga, se pierde el formulario | Corregido: borrador automático, aviso al salir, pestaña en la URL |
| `confirm()` nativo; doble envío posible | Corregido |
| Placa WLM-452 y 42 350 km fijos en el formulario | Corregido: km del vehículo elegido |
| Acta: NOK y BLOQUEADO salían en verde; faltaban 2 documentos; tablas partidas al imprimir | Corregido |
| Tablero sin estados de carga ni de error | Corregido |
| Etiquetas sin vincular, botones tri-estado sin `aria-pressed` | Corregido |
| Texto de 12–13 px, enlaces de 28 px de alto en el celular | Corregido para pantallas táctiles |
| Diagrama de daños diminuto en el celular | Corregido: la silueta se ve más grande y se desliza a los lados; pines de 36 px |
| Siluetas PNG de 300–500 KB | Corregido: WebP |
| Sin PWA (icono en pantalla de inicio) | Corregido en parte: manifest e íconos (el manifest es público en Caddy). Falta service worker y cola sin conexión |
| Formulario de entrega de 7 pantallas sin pasos | Pendiente: asistente por pasos |
| Fotos de daños y del odómetro | Pendiente: subida de fotos |

## 7. Operación y despliegue

| Hallazgo | Estado |
|---|---|
| Healthcheck consultaba toda la flota cada 30 s | Corregido: `/api/health` |
| Logs de Docker sin límite | Corregido |
| `xlsx@0.18.5` con CVE y sin uso; `@anthropic-ai/sdk` sin uso | Corregido: desinstalados |
| `prisma db push` sin migraciones | Pendiente |
| Respaldo solo en el mismo servidor, restauración no probada | Pendiente: copia fuera del servidor (Drive o S3) y una prueba de restauración |
| Sin monitor externo ni alertas de caída | Pendiente |

### Antes de publicar estos cambios

- El esquema cambia (índices y `Restrict`). Al arrancar, `prisma db push` reconstruye tablas de SQLite, así que hay que correr un respaldo justo antes: `/opt/backups/vehiculos/respaldo.sh`.
- Verificado en local: `tsc` limpio, `next build` correcto, entrega completa de punta a punta (recepción con NOK y un daño, acta y Excel V4.00) y QA con Playwright a 390 y 1440 px sin errores de consola, sin scroll horizontal y sin diálogos nativos.
- `seed.ts` ahora se niega a correr en producción.

## 8. Datos ficticios que saldrían en documentos oficiales

- NIT por defecto `900.123.456-7` (ya se quitó del esquema; queda en los vehículos de prueba).
- Placas, VIN y motores inventados; entregas y recorridos de ejemplo.
- Revisiones de junio a noviembre firmadas por «Jonathan Gonzalez» y «Laura Méndez».
- Entidades aseguradoras y números de chip inventados.
- `prisma/seed.ts` borra todas las tablas al ejecutarse: nunca correrlo en producción.

**Decisión:** listado real de vehículos (placa, tipo, marca, modelo, VIN, motor, fechas de SOAT, tecnomecánica y póliza), conductores (cédula, licencia, categoría, vigencia) y NIT y razón social.

## 9. Lo que conviene agregar (por valor)

1. **Gestión de vehículos y conductores** (crear, editar, dar de baja) y **carga masiva desde Excel**. Hoy solo existe la consulta.
2. **Alertas de vencimiento por correo o WhatsApp** a 30, 15 y 7 días (SOAT, tecnomecánica, póliza, licencia, extintor, botiquín). La tarea diaria ya calcula la lista; falta el canal de envío.
3. **Usuarios y roles** (conductor, logística, HSEQ) con un usuario por persona.
4. **Historial por vehículo**: entregas, recorridos, daños con estado «reparado», mantenimientos y costos.
5. **Indicadores HSEQ**: km recorridos, novedades por cada 1 000 km, días bloqueado, cumplimiento de la revisión mensual.
6. **Excel completos**: V4.00 con fila 3, daños y firmas; V1.00 con filtro de fechas; V3.00 con firma.
7. **Fotos** de daños y del odómetro.
8. **Entrega por pasos** en el celular y modo sin conexión con cola de envíos.
9. **Integración real con MantoIA** en cuanto haya URL y clave.
10. **IA real**, si se quiere: lectura del odómetro en la foto y chat de despacho con un modelo.
