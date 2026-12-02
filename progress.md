# Progreso del proyecto (28 nov 2026)

Léelo junto con `LEEME-PRIMERO.md`. Rama de trabajo: `ccr-2b9646ac-ks35za`. **`main` = rama hasta `06e9b0e`** (todo lo de abajo ya está en `main`, salvo que se indique). Pages: https://uscolabmedia.github.io/SABERES-LABOYANOS/

## Reglas de trabajo (el usuario las fijó)
- Respuestas en español, estilo caveman (cortas). Presupuesto 0 pesos.
- **Merge a `main` solo con permiso explícito del usuario** (`git push origin HEAD:main`, avance rápido).
- Diseño nuevo → propuesta/boceto en PNG antes de construir. Arreglos pequeños: directo, con prueba que falle antes y pase después.
- **Siempre, en horizontal:** pantalla completa disponible y nada encimado. Ver `CLAUDE.md`. `tests/usabilidad.js` lo exige.
- Datos históricos del juego: solo los verificados en `docs/nivel2-fuentes.md` y `docs/nivel4-fuentes.md` (lo leen estudiantes y docentes). Lo de una sola fuente se atribuye («según …»).

## Hecho
- **Libro y mesa:** libro realista (fases 1–4: mesa de madera carbón, portada de cuero, páginas curvas con costura, luz de lámpara, polvo, viñeta). Sombras ajustadas por rendimiento.
- **Cuentas y partidas** con Supabase real (sin recuperación de contraseña, avisado).
- **Nivel 1 (café)** completo: finca, cosecha, oleadas, trivia.
- **Orden de niveles:** 1 Café · 2 Alfarería · 3 Caballos · 4 Música y Danza (festival, baile y reinado al final). Atuendos por etapa en `muneco.js`.
- **Nivel 2 (alfarería)** completo: `finca.html?nivel=2` (taller, 3 pistas con datos verificados, nombra a Cecilia Vargas Muñoz), `alfareria.html` (fabricación en cadena, 1–4 jugadores), `carrera.html` (diseña tu chiva y corre el Anillo, 1–4 jugadores en red), `trivia.html?nivel=2` (15 preguntas con fuente). El taller se abre en el libro al superar El Café.
- **Carrera nueva (28 nov):** `carrera.html` + `carrera.js` ya son el runner por carriles: 3 carriles, avance automático, cámara persecutoria, Pitalito → Laguna Guaitipán → San Agustín → Isnos → Saladoblanco → Pitalito, rivales de máquina, carga frágil de 3 piezas, bidones de combustible, paradas que reparan, turbo por tanque (5 bidones llenan el tanque y el turbo lo gasta de una; ×1.8 de velocidad), teclado/mando/táctil y estrellas por puesto. Sala de `red.js` para 1–4 jugadores: el anfitrión simula y los invitados envían carril y turbo (estado a 15 Hz). Conserva `PROG.chiva`, `PROG.carrera` y `R.estrellas`. El prototipo aislado `carrera-runner.html` se retiró. Prueba `tests/carrera.js`.
- **Controles:** botón único de Acción (tocar = tomar; mantener = usar) y Soltar; sin atascos; mismo esquema en PC, mando y celular. Motor común `estaciones.js`.
- **Celular:** modo compacto en horizontal, sin selección de texto al mantener, sonido que se reanuda al volver a la app, aviso «Gira el celular» en vertical.
- **Arreglos de avisos:** montañas de la finca ya no tiemblan; el usuario aparece bajo el jugador y en los diálogos.
- Sonido real al abrir el libro (Pixabay, `assets/libro-abrir.mp3`, con respaldo sintético). Texturas horneadas en `assets/` (`arte/texturas/`).

## Pruebas (carpeta `tests/`, Playwright + Chrome del sistema)
`node tests/<nombre>.js` — ayudas en `tests/lib.js` (servidor local, three.js local, bloquea fuentes remotas). Nombres: `orden`, `trivia_nivel`, `explora`, `cosecha_regresion`, `alfareria`, `alfareria_red`, `calibra_fabricacion` (jugador automático: estrellas y puntos), `recetas`, `carrera`, `mapa_nivel2`, `contenido2`, `tactil_sonido`, `oleadas_horizontal`, `montes`, `nombre`, `girar`, `usabilidad`, `personaje`, `finca_celular`. Variable `THREE_JS` = ruta a three.min.js r128. `CHROME_PATH` permite elegir Chrome en Windows. Todas pasaban al último commit.

## Pendiente (en este orden sugerido)
1. ~~Bitácora `docs/arreglos.md` y `tests/usabilidad.js`~~ **hecho** (0 problemas en pantalla inicial de las 10 páginas × 3 vistas). Falta ampliarla a pantallas en marcha (banners, diálogos, fin de partida).
2. ~~Aviso 3~~ **hecho:** el personaje se elige al crear la partida con dos retratos sin etiqueta de género y se cambia en Mi progreso; ella empieza sin gorra. Prueba `tests/personaje.js`.
3. ~~Aviso 4~~ **hecho:** joystick en la finca y el taller, cuadros compactos en horizontal, pantalla completa en el celular (botón ⛶ y primer toque en horizontal; `Papel.pantallaCompleta()`). Prueba `tests/finca_celular.js`. Falta probar en celular real (en iPhone no hay pantalla completa). Notas del Nivel 2 (28 nov, solo anotadas, ver `docs/ideas.md` 4b): pantalla completa no se activa en horizontal; los cuadros de El Taller tapan mucho en horizontal; sin joystick (= este aviso).
4. ~~Aviso 5~~ **hecho (rama, no en main):** fabricación por pedidos con receta (clientes NPC, 4 figuras, taller en 3 columnas, repisa, red). Pruebas `tests/recetas.js`, `tests/alfareria.js` (tarda ~6 min), `tests/alfareria_red.js`. Estrellas [15,45,130] calibradas con `tests/calibra_fabricacion.js` (jugador automático experto/medio/novato; solo 300 s, equipo 180 s, secar 6 s, hornear 8 s, chiva 40 puntos). Falta contrastarlas con una partida real. Falta probar red en celulares reales.
4b. ~~Runner de carrera~~ **hecho (28 nov):** `carrera.html` es el runner por carriles con sala `red.js` (anfitrión simula; invitados envían carril y turbo; estado a 15 Hz). Paisajes propios por zona (café, laguna, estatuas, cañón, jardín), letreros legibles y **de una sola pieza** (el tablero se clava sobre los dos postes, tanto en los portales de pueblo como en los carteles de zona), **turbo a tanque**: los bidones de combustible llenan 5 tanques y el turbo gasta el tanque entero (más rápido: ×1.8 durante 1,6 s, la cámara abre el campo de visión y al terminar vuelve); los rivales de máquina también lo usan, pero llenan su tanque en ~36 s de recorrido para que recoger bidones valga la pena. Render interpolado para quitar el temblor. El final celebra con papelitos y fanfarria, sin temblor de pantalla y con la música de vuelta a su tempo. Prueba `tests/carrera.js` (42 comprobaciones). Falta probarlo en celular real y con estudiantes, y validar con un docente el orden de paradas del Anillo.
5. **Nivel 3 Caballos:** referencia del usuario https://youtu.be/Rvs7O4oqgGo?t=168; falta definir qué mecánica tomar.
6. **Nivel 4 Música y Danza** (Zelda ocarina + baile de flechas/Club Penguin, reinado con corona) y **La Orquídera** (personaje 3D, `arte/personajes/orquidera/`; Opus, esfuerzo alto, empezar por la cara).
7. Menores del revisor del Nivel 2 (en `docs/ideas.md` y abajo): cuenta 3-2-1 invisible para invitados, pistas de trivia que no contienen la respuesta, trivia 2 con textos del café si `nivel2.json` falla, falta bloqueo de nivel en `trivia.html?nivel=2`/`finca.html?nivel=2`, aviso de modo en red de fabricación, `cambiado()` guarda en cada carga.
8. Pulir colores pálidos del taller y de la fabricación.
9. **Validar contenidos con un docente de Pitalito** y abrir los enlaces oficiales (el entorno no pudo abrirlos).
10. **No probado:** red entre celulares reales (WebRTC/PeerJS), mandos reales, rendimiento en celular real.

## Pendientes menores de la fabricación por recetas (revisiones del 28 nov)
- Devolver el foco a la tarjeta al cerrar la receta; atrapar el foco dentro de la ventana.
- Texto de las tarjetas ~11 px en horizontal (nombres largos con «…»); en PC las tarjetas van centradas.
- Clientes (muñecos) pequeños, sin colisión; `finish()` no los limpia ni libera sus mallas.
- Pruebas faltantes: soltar a medias en la Mesa; repisa → devolver pieza con manos vacías; chiva sin cliente en Pintura; chiva a medio pintar conserva colores; «Receta del juego» en jarrón y frutero.
- Prueba de red con una sola página (no con un invitado real). Estrellas calibradas con jugador automático (`tests/calibra_fabricacion.js`); falta contrastar con una partida real.

## Decisiones abiertas para el usuario
- Traje de la etapa 4 cambió por el reordenamiento (muñeca sin sombrero en la cabeza, con flores y mochila; muñeco con poncho): ¿está bien?
- Un compañero sin las 3 pistas que entra por enlace de sala a fabricación/carrera vuelve a la exploración: ¿se permite entrar a jugar en grupo?

## Notas técnicas
- Three.js r128 (colores hex lineales → `.convertSRGBToLinear()`; sin `CapsuleGeometry`).
- Cielo de la carrera: los `THREE.Color` que van a los uniformes llegan al shader como lineales (las texturas sí se decodifican de sRGB), así que ACES los levanta; por eso `ZONES[].alto` se eligió invirtiendo ACES+sRGB (el hex es oscuro a propósito) y `bruma` no se invierte, porque es el mismo color de `scene.fog`.
- Final de la carrera: la interpolación de `renderCars` solo vale mientras la simulación avanza. En la cuenta atrás, en pausa o al terminar, `oS` no se renueva y la chiva vibraba entre dos posiciones (se veía «acelerada»). Ahora en esos estados se dibuja en `s` exacta y el temblor de cámara se apaga en `frame()` (antes su decaimiento vivía en `step()`, que no corre al terminar y lo dejaba clavado). La celebración es DOM (`#fiesta`), encima de la hoja de resultados, y la música vuelve a su tempo (`Sound.fast = false`).
- Ganchos de prueba con `#prueba`: `__i` (index), `__f` (finca), `__c` (cosecha), `__a` (fabricación), `__r` (carrera), `__o` (oleadas), `__t` (trivia).
- Estaciones nuevas: copiar el patrón de `alfareria.html` (bucle y red propios) y usar `Estaciones.entrada`, `colocarLetreros`, `botonAccion`.
- `data/nivelN.json` y `data/triviaN.json` alimentan `finca.html?nivel=N` y `trivia.html?nivel=N`.
- Plan y diseño del Nivel 2: `docs/superpowers/plans/` y `docs/superpowers/specs/`. Ideas y avisos de probadores: `docs/ideas.md`.
