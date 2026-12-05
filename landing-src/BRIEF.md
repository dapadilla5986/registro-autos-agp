# BRIEF · Entrada de Registro de autos (vehiculos.agptrcompanies.com)

Autor: Claude por delegación explícita de David (2026-11-12: "crea una landing así como los demás proyectos con scrolling y demás utilizando vertex de AGP"). Lenguaje visual heredado de la app (tema navy de Reuniones).

## Qué es y para quién
Página pública de entrada al sistema de asignación, inspección y entrega de vehículos de Grupo AGP (formatos ISO V1.00, V3.00, V4.00). La ven el personal de logística, HSEQ y los conductores antes de entrar (la app pide usuario y clave).

- **Al final debe creer:** "Cada vehículo de AGP tiene su jornada registrada, paso a paso, y entrar me toma un clic."
- **Acción única:** entrar a la app. Etiqueta del CTA en toda la página: **"Entrar"**.

## Vibra
Bitácora de patio · jornada de un vehículo de 05:50 a 17:45 · reloj de taller · hoja de control con sellos.
Referencias: el tablero de horarios con tambores mecánicos de una estación; la bitácora en papel que firma el jefe de planta; una tira de contactos fotográficos de un rodaje.

Rango estético: **denso** (es un registro: horas, placas, OK/NOK). Oscuro navy como la app, un solo acento (azul AGP #2f8cff). Tipografías: Barlow Condensed (titulares de bitácora) + IBM Plex Mono (horas, placas). Sin Inter.

## Gramática: lista de cortes rítmica
La página es la jornada de un vehículo contada en **14 cortes** cortos (≤ 1 vh cada uno), cada corte con una hora en el tambor del reloj. Sin tramos fijos, sin películas de scroll, sin parallax, sin spotlight. El pico vive en el chrome fijo (el tambor).
Por qué no las otras: película de una toma es el esqueleto de 11 webs y ya la usó Documental; mundo continuo lo usaron Intranet y Documental; galería lo usó MantoIA; superficie viva, Oficina; escenario partido, Cuba; editorial y póster no sirven a un registro de operación con 14 pasos. Una jornada por horas ES una lista de cortes.

## Recorrido (beats) y curva de sensación
| # | Hora | Corte | Beat | Sensación — causa |
|---|---|---|---|---|
| 1 | 05:50 | Patio AGP al amanecer, el platón esperando | Reconocimiento | quietud — luz azul, el patio vacío, el titular "La jornada de cada vehículo, registrada." |
| 2 | 06:02 | QR en el parabrisas | Sustancia | reconocimiento — un QR real (del sitio) montado en DOM sobre la foto |
| 3 | 06:08 | Documentos en la guantera | Sustancia | orden — lista real OK/NOK/NA en DOM |
| 4 | 06:12 | Chips de peaje y gasolina | Sustancia | detalle |
| 5 | 06:17 | Baúl: extintor, botiquín, gato | Sustancia | detalle (texto que se arma: 7 elementos) |
| 6 | 06:24 | Carrocería: rayón en la puerta | Tensión | alerta — barrido antes/después que destapa el rayón con su código "R" |
| 7 | 06:31 | Firma en la tableta | Compromiso | cierre del acta |
| 8 | 06:40 | Salida por el portón | Giro | energía — el tambor empieza a correr |
| — | 06:40 → 17:45 | **Silencio**: corte negro de 0.6 vh con solo el tambor girando | — | el día pasa |
| 9 | 17:45 | Llegada al patio al atardecer, odómetro | **Pico** | "el tambor corrió 11 horas en un segundo y se detuvo en 17:45 con el camión de vuelta" |
| 10 | 17:52 | Llave con tarjeta roja: bloqueo HSEQ | Tensión | el centinela retiene un vehículo |
| 11 | Mes | Jefe de planta con la hoja de revisión | Sustancia | rutina mensual (V3.00) |
| 12 | ISO | Los tres formatos impresos sobre el escritorio | Opciones | los Excel oficiales salen diligenciados (contadores reales: 3 formatos, 5 tipologías, 7 códigos) |
| 13 | Flota | Las 5 tipologías en fila | Opciones | amplitud |
| 14 | Ahora | Corte final a sangre: "Entrar" | Compromiso | resuelve y se queda quieto |

**Pico:** corte 9 (llegada), con el silencio del corte negro antes y el tambor como protagonista.
**Es la web donde** ves pasar la jornada de un vehículo de AGP corte a corte, con el reloj de la bitácora corriendo arriba, y al final entras.

## Partitura
| Beat | Efecto | Por qué |
|---|---|---|
| 1 Patio | aparición (titular sube 14 px) | suelo: la escena ya está |
| 2 QR | superficie viva: QR real en DOM (SVG) | lo real ancla |
| 3 Documentos | texto que se arma (filas OK/NOK escalonadas) | es una lista |
| 4 Chips | aparición | respiro |
| 5 Elementos | texto que se arma | otra lista, distinto ritmo |
| 6 Carrocería | barrido clip-path antes/después con pin "R" | cambio de estado |
| 7 Firma | aparición + trazo SVG que se dibuja (stroke-dashoffset) | la rúbrica |
| 8 Salida | deriva de color (navy → negro) | prepara el silencio |
| Silencio | tambor girando (chrome) | el día |
| 9 Llegada | contador real: km del tambor no, solo hora; imagen al atardecer; aparición | pico en el chrome |
| 10 Bloqueo | barrido iris (una vez) | el sello rojo |
| 11 Mes | aparición | rutina |
| 12 ISO | contadores reales (3 · 5 · 7) | datos ciertos del sistema |
| 13 Flota | paneo lateral de 5 fichas (scroll horizontal nativo, sin pin) | gama |
| 14 Entrar | CTA a sangre, imán solo en escritorio | compromiso |

Familias: aparición · superficie viva · texto que se arma · barrido · deriva de color · contador · paneo nativo · puntero. 8 familias, nunca la misma dos veces seguidas, 0 películas de scroll.

## Movimiento firma
**El tambor de la bitácora**: en la barra fija, un reloj de tambores mecánicos (HH:MM) que gira con el scroll y marca la hora del corte visible. Entre la salida y la llegada corre 11 horas en el corte negro. En el corte final el tambor se detiene en la hora real del visitante y se vuelve parte del botón "Entrar". Además, la barra lleva una cinta con los pasos reales del protocolo (marquee lento) que resalta el paso actual.

## Puerta de huellas
| Dimensión | Esta | Difiere de |
|---|---|---|
| Gramática | lista de cortes rítmica | todas las filas (ninguna la usó) |
| Nav | barra ruidosa: tambor horario + cinta de pasos + Entrar | todas |
| Hero | corte de menos de un viewport: patio al amanecer con el platón, titular en banda | todas |
| Forma | 14 cortes ≤ 1 vh, un silencio negro, sin pins | todas |
| Cierre | corte abrupto a sangre con "Entrar" y el tambor | todas |
| Firma | tambor de bitácora que corre con el scroll | todas |
Pasa en 6 de 6 contra cada fila.

## Reglas
Sin cifras inventadas: los únicos números son 3 formatos, 5 tipologías, 7 códigos de daño y las horas del guion (son el guion, no estadísticas). Sin texto en imágenes generadas (el QR, los OK/NOK y las etiquetas van en DOM). Logo AGP en DOM. Movimiento reducido: tambor estático con la hora de cada corte, sin barridos ni marquee. Celular: imagen 9:16 propia en 4 cortes clave, el resto recorte con `object-position`.

## Assets (Nano Banana, gemini-2.5-flash-image, llave "vertex de AGP")
13 escenas 16:9 + 4 verticales (patio, carrocería, llegada, final). Sin Veo: el crédito de la llave AGP está casi agotado según COSTOS de Oficina AGP. Registro en COSTOS.md.
