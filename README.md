# PMaker — prototipo de platform maker cooperativo (1–4 jugadores)

HTML5 Canvas, Three.js y JavaScript en el navegador, sin build. Un servidor Node pequeño sirve el juego y las salas en línea.

## Correr

```bash
npm install
npm start
```

Abrir http://localhost:8000. Pruebas sin navegador: `npm test`. Prueba de la conexión directa en un Chromium real: `npm run test:browser`.

Sin el servidor (por ejemplo, con `python3 -m http.server`) funciona todo menos el modo en línea.
Los mundos también se comparten con un enlace (`...#lvl=...`) que lleva el mundo entero comprimido.

## STILL FIVE · Campaña

Abre [Campaña](http://localhost:8000/#campana), elige un retrato y pulsa **Iniciar misión**. Puerto Áureo abarca el prólogo y el primer capítulo para 1 a 4 jugadores locales. Para unirse, pulsa saltar en cada dispositivo durante la selección.

Tras abrir el puente, puedes entrar por el mercado o bajar a la casa de bombas. Hay nueve zonas conectadas a los dos muelles, 21 pasajes de ida y vuelta y ocho secretos. Lo que hagas en 2472 puede cambiar los caminos de 2619.

Pulsa **S** junto a un acceso o una máquina. Usa **S + Espacio** para bajar por una pasarela. **M** abre el mapa y pausa la partida. Usa **V** si alguien juega con el teclado derecho o toca **Mapa**. Consulta **Zona** para ver los pisos y las salidas. Al terminar, **Final y exploración** permite volver a las dos épocas con el desenlace intacto.

En [Duelos](http://localhost:8000/#duelos) puedes enfrentarte directamente al Testigo y al Prototipo. Elige **Normal** o **Desafío**, un operativo y un rival. Cada intento empieza con cinco cargas de salud y conserva intacta la partida de campaña. En el selector, **S** cambia de rival, **E** alterna la dificultad y **Enter** inicia el combate.

En [Práctica](http://localhost:8000/#practica) puedes probar las cuatro técnicas contra un blanco mecánico. Pulsa **1–4** o toca un retrato para cambiar de operativo y **R** para reiniciar. El contador separa los impactos del daño. La barra bajo el combo se llena cuando la técnica vuelve a estar disponible.

| Acción | Teclado izquierdo | Teclado derecho | Mando | Táctil |
| --- | --- | --- | --- | --- |
| Mover | A / D | ← / → | Palanca | ◀ / ▶ |
| Saltar | Espacio o W | ↑ | A | ↑ |
| Atacar | E | Coma | B | ✦ |
| Especial | Q | M o 3 numérico | Y | ◆ |
| Esquivar | Shift izquierdo | Shift derecho | X | » |
| Parar o usar | S | ↓ | ↓ | ◇ |
| Reanimar junto al compañero | Mantén S | Mantén ↓ | Mantén ↓ | Mantén ◇ |

Mantén el ataque para encadenar tres golpes o pulsa de nuevo al conectar para acelerar los dos primeros. Pulsa abajo justo antes del impacto para interrumpir una embestida o devolver un disparo. En el aire, abajo y ataque permiten rebotar sobre el rival. Cerca de un dispositivo, el mismo botón de abajo lo activa. La pausa muestra los controles de cada integrante y la mezcla de música y efectos.

| Operativo | Combo con teclado izquierdo | Efecto |
| --- | --- | --- |
| Indar | E → E → Q | El ariete cargado rompe la guardia del custodio. |
| Kaiku | E → E → Q → E | Dos ráfagas al despegar preparan un disparo perforante en el aire. |
| Tsugu | E → E → E → Q | La llave marca al rival y la torreta prioriza ese blanco. |
| Limen | Q → E → E → E | El campo atrae enemigos y el tercer golpe lo hace implosionar. |

Consulta la [guía de técnicas](docs/combate-still-five.md) para los picados, las ventanas de enlace y el juego en equipo.

En cooperativo local, mantén el botón de parar durante un segundo junto al compañero caído. El enlace se corta si te mueves, atacas o recibes daño. El compañero recupera dos cargas de salud. Si cae todo el equipo, la campaña vuelve al punto de control.

Contra los jefes, el rombo turquesa señala el momento de atacar. La línea bajo la barra indica cuánto dura la apertura. Los dos segmentos de la barra del Testigo corresponden a los anclajes de la izquierda y la derecha. Las dos marcas del Prototipo indican dónde se desprenden las placas.

En la selección de operativos puedes comparar **Bocetos**, **Reposo**, **Carrera**, **Salto** y **Combate**. El juego y las vistas previas comparten el dibujo articulado de cada personaje.

Las elecciones, los accesos y los hallazgos se guardan en el navegador, aparte de las partidas de juego libre. **Nueva campaña** permite probar otra ruta. La [guía de campaña](docs/campana-still-five.md) explica las decisiones y el arco de los siete capítulos. Los [bocetos](docs/arte-still-five.md) y [fondos de Puerto Áureo](docs/arte-puerto-aureo.md) muestran al equipo, K-17 y el puerto en las dos épocas.

Con WebGL 2, Three.js dibuja las dos Peregrinas y el atracadero. La campaña también se puede jugar en Canvas 2D. Web Audio genera la música y los efectos en el navegador.

## En línea: salas

**En línea** en el menú:

- **Crear sala 🌍 pública**: aparece en la lista de salas públicas y cualquiera puede entrar.
- **Crear sala 🔒 privada**: no aparece en ninguna lista; sólo se entra con el **código** de 5 letras o con el enlace de **🔗 Invitar** (`...?room=CODIGO`), que entra directo a la sala.
- Hasta **4 jugadores por sala** en total. Cada máquina puede aportar varios jugadores locales (teclado, mandos), igual que en la sala local.
- El anfitrión elige el mundo (los incluidos o uno de "Mis mundos") y empieza; también decide pasar al siguiente, repetir o volver a la sala.
- Si el anfitrión se va, la sala se cierra para todos. Si se va un invitado, sus jugadores desaparecen de la partida.
- No se puede entrar a una sala que está en plena partida: hay que esperar a que vuelvan a la sala.

**Cómo funciona (con predicción local):**

- Cada máquina **simula a sus propios personajes**, así que los controles responden al instante, haya la latencia que haya. Cada paso envía el estado de sus personajes **directo a todos** (anfitrión y demás invitados), así cada uno ve a los otros con un solo viaje por la red, sin esperar a la foto del anfitrión.
- El anfitrión simula **todo lo demás**: enemigos, monedas, poderes, orbes, portales, checkpoints y la meta. Manda una "foto" del mundo unas 30 veces por segundo.
- Cuando el mundo afecta al personaje de un invitado (rebotar al pisar un enemigo, recibir un golpe, tomar un poder u orbe, cruzar un portal), el anfitrión le manda ese efecto y la máquina del invitado lo aplica.
- Los disparos de poder los crea el anfitrión, así todos ven el mismo proyectil.
- **Interpolación:** los estados llegan a saltos o a tirones. Los demás jugadores y los enemigos se dibujan un poquito en el pasado, mezclando entre las posiciones recibidas, así se mueven suaves. Cada mensaje lleva la hora en que se envió, así que los tirones de la red no se notan, y ese "poquito" se ajusta solo según lo estable que esté la red: con red estable son unos 20 ms; con una red irregular sube lo justo para que siga viéndose suave. Sólo afecta al dibujo: la física usa la posición real. Los saltos grandes (reaparecer, portal) se dibujan al instante.
- Sólo el anfitrión puede mandar fotos, listas de jugadores y efectos; de un invitado sólo se acepta el estado de sus propios personajes.

**Lo que todavía se nota con latencia alta:** los demás jugadores se ven atrasados lo que tarda un mensaje en llegar (más unos 20 ms de interpolación con red estable), y los enemigos lo que tarda la foto, y los efectos del mundo sobre tu personaje (rebote, golpe) llegan con ese mismo retraso. Como es cooperativo, el anfitrión confía en la posición que le manda cada invitado.

### Misma Wi-Fi: conexión directa

Si los jugadores están en la **misma red** (por ejemplo, dos celulares en la Wi-Fi de casa), el juego los conecta **directo** entre sí con WebRTC. Los mensajes van de un celular al otro sin pasar por el servidor, así que el retraso es el de la Wi-Fi (unos pocos milisegundos), aunque el servidor esté lejos.

- No hay que hacer nada: se crea o se entra a la sala igual que siempre. El servidor sólo los presenta.
- En la sala, la tarjeta de cada jugador muestra cómo está conectado: **⚡ Directo**, **🔌 Conectando…** o **🌐 Por servidor**.
- Si la conexión directa no se logra en 8 segundos, todo sigue por el servidor, como antes. Puede pasar si están en redes distintas, o en Wi-Fi que aíslan a los dispositivos (las de invitados, las de oficina u hotel suelen hacerlo).
- Por la conexión directa el estado de los personajes y las fotos del mundo viajan por un canal que no reintenta (si se pierde uno, el siguiente ya es más nuevo); lo demás va por un canal confiable.
- **Opcional, redes distintas:** con `?stun=stun:servidor:puerto` en la dirección del juego también se intenta la conexión directa por internet. Por defecto no se usa ningún servidor externo.

### Jugar con compañeros

**Con Docker (recomendado para un servidor):** en cualquier máquina con Docker (un VPS, una Raspberry, la PC de la oficina):

```bash
docker compose up -d --build
```

o sin compose:

```bash
docker build -t pmaker .
docker run -d -p 8000:8000 --restart unless-stopped --name pmaker pmaker
```

Queda en `http://IP-DEL-SERVIDOR:8000` (abrir el puerto 8000 en el firewall). Para usar otro puerto: `PMAKER_PORT=80 docker compose up -d`. Para actualizar después de cambiar el código, se repite el mismo comando.

Para que tus amigos entren desde internet con un dominio y HTTPS, pon delante un proxy (Caddy, Nginx, Traefik) que reenvíe también los WebSockets de `/ws`. Con Caddy basta con `tu-dominio.com { reverse_proxy localhost:8000 }`. El juego usa `wss://` solo cuando la página está en `https://`.

Las salas viven en memoria: reiniciar el contenedor cierra las salas abiertas. Las partidas guardadas y "Mis mundos" están en el navegador de cada jugador, así que no se pierden.

**Sin Docker:**

- **Misma red (oficina/casa):** uno corre `npm start` y los demás abren `http://IP-DE-ESA-MÁQUINA:8000`.
- **Por internet:** desplegar este repo en un servicio que corra Node con WebSockets (Render, Railway, Fly.io…), con el comando de inicio `npm start` (usa la variable `PORT`).
- **Juego en hosting estático + servidor aparte:** abrir el juego con `?server=wss://tu-servidor/ws`. Las invitaciones conservan ese parámetro.

## Controles

| Dispositivo      | Moverse | Saltar      | Dash            | Poder              | Bajar / aplastar |
|------------------|---------|-------------|-----------------|--------------------|------------------|
| Teclado WASD     | A / D   | W o Espacio | Shift izq. o F  | E o G              | S                |
| Teclado flechas  | ← / →   | ↑ o Num0    | Shift der. o .  | Ctrl der. o ,      | ↓                |
| Mando (1–4)      | Stick / cruceta | A   | X / RB / RT     | B / Y / LB         | ↓                |
| Táctil           | botones en pantalla |  | ⚡              | ✦                  | ▼                |

## Partidas y mundos desbloqueados

**Jugar mundos** abre 3 ranuras de partida. En cada una puedes **continuar**, empezar una **nueva** o **borrarla**.

- Al empezar sólo está desbloqueado el primer mundo. **Completar un mundo desbloquea el siguiente.**
- En la pantalla de mundos eliges cualquiera de los desbloqueados, para avanzar o para repetir y mejorar tus récords (mejor tiempo, más monedas, menos muertes). El siguiente por jugar aparece resaltado.
- El progreso **se guarda solo** al completar cada mundo, en el navegador (localStorage).
- **⬇ / ⬆**: guarda una partida en un archivo y cárgala en otra ranura, otro navegador u otro dispositivo.
- Los mundos de "Mis mundos" y los compartidos por enlace se juegan sueltos y no afectan a las partidas.

## Poderes

Sólo se obtienen recogiéndolos en el mundo, y cada objeto se puede tomar **una sola vez** (desaparece al agarrarlo).
No se acumulan: cada jugador lleva **un poder a la vez**, y tomar otro reemplaza al anterior. Si ya tienes ese mismo poder, pasas por encima sin gastarlo y queda para otro jugador.
Al recibir un golpe pierdes el poder en vez de morir.

Los **orbes** (`D` doble salto, `W` salto de pared) siguen la misma regla: desaparecen al tomarlos y cada jugador lleva **una sola habilidad extra** a la vez, encima de las de su personaje. Tomar otro orbe reemplaza la anterior, y si tu personaje ya tiene esa habilidad, el orbe queda para otro jugador. La habilidad del orbe se conserva al morir.

- **🔥 Fuego** (`F`): bolas de fuego que rebotan y queman enemigos.
- **❄ Hielo** (`I`): congela enemigos 5 s; el enemigo congelado se puede pisar como plataforma y se rompe con dash o aplastando.
- **🌙 Luna** (`L`): gravedad baja, saltos altos y lentos.

Un poder nuevo es una entrada en `POWERS` ([src/game/powers.js](src/game/powers.js)). Si dispara algo, el proyectil es una entidad más.

En la sala de jugadores, cada dispositivo se une pulsando SALTAR, elige personaje con ←/→ y se empieza con Enter o Start.

## Portal de gravedad

El portal (`V` en el editor) invierte la gravedad de quien lo atraviesa: el personaje cae hacia el techo, camina por él y salta hacia abajo. Al volver a cruzar un portal, la gravedad se normaliza (y también al morir). Todo funciona igual al revés: saltar, rebotar en resortes, pisar enemigos (desde abajo), habilidades y poderes. Detalles:

- Con gravedad invertida, si sales por arriba del mundo mueres, igual que al caer por abajo. Los mundos con portal necesitan techo.
- Para que una plataforma atravesable (`=`) sostenga a alguien con gravedad invertida, gírala 180° (ver abajo).
- El mundo **1-5 Gravedad al revés** muestra cómo usarlo.

## Peligros

- **Pinchos `^`**: girables (suelo, techo, paredes).
- **Sierra fija `z`**: gira en su lugar.
- **Sierra móvil `Z`**: va y vuelve hasta chocar. Su rotación define la dirección (horizontal o vertical); la flecha roja lo muestra. Las sierras no se pueden pisar ni destruir.
- **Plataforma móvil `M`**: va y vuelve en la dirección de su rotación (la flecha la muestra) entre los bloques sólidos que encuentra; subiendo deja una fila libre bajo el techo para quien va encima. Varias `M` seguidas en la misma fila forman una plataforma más larga. Se pisa desde arriba (desde abajo con gravedad invertida), se atraviesa desde los lados y lleva a quien va parado encima. En línea, cada máquina la calcula con un reloj que sigue al del anfitrión, así quien va encima no tiembla aunque haya latencia.
- **Dron vigilante `R`**: patrulla en el aire. Si te ve dentro de su cono de visión (sin paredes en medio) se detiene, el ojo parpadea en rojo como aviso y dispara hacia ti. No ve hacia atrás ni muy abajo: puedes esconderte detrás de muros o pasar por debajo. Se destruye pisándolo, con dash o con fuego; congelado deja de disparar y sirve de plataforma.
- **Fantasma `h`**: atraviesa paredes y persigue al jugador más cercano, pero si **alguien lo mira** (de frente y cerca) se queda quieto tapándose la cara. En cooperativo, uno puede vigilarlo mientras los demás avanzan. No se puede pisar: sólo lo deshace el fuego; congelado flota como plataforma.
- **Topo `m`**: escondido bajo tierra es inofensivo. Cuando te acercas, la tierra tiembla y asoma un rato: ahí se puede pisar, pero de lado hace daño. Si alguien **aplasta** el suelo a su lado mientras está escondido, sale **mareado**: no hace daño y se puede pisar.
- **Cañón `K`**: bloque sólido que dispara balas lentas hacia donde apunta (gíralo). Sólo dispara si hay alguien cerca. Las balas hacen daño de lado, pero se pueden **pisar para rebotar**; con hielo quedan flotando como plataforma y con fuego se destruyen.

El mundo **1-6 Fábrica** es el primer nivel **difícil**: los combina con cintas, plataformas móviles sobre lava, ventiladores, un puente frágil bajo fuego cruzado y un interruptor, con sólo dos checkpoints.

## Terreno

- **Cinta transportadora `>` / `<`**: bloque sólido que arrastra hacia su lado a quien está encima (jugadores, enemigos, bolas de fuego), sin meterlo en las paredes.
- **Interruptor `!`**: se activa golpeándolo **con la cabeza** (desde abajo; con gravedad invertida, desde arriba). Alterna los **bloques rojos `r`** (sólidos al empezar) y los **azules `b`** (aparecen al activarlo). Todos los interruptores del mundo comparten el mismo estado. Si un bloque tiene que aparecer donde hay alguien, espera a que se quite. En línea lo cambia el anfitrión: el golpe de un invitado se le avisa y llega a todos en la foto.
- **Ventilador `f`**: sopla hacia la cara de su rotación (arriba al ponerlo) hasta 6 bloques o hasta un bloque sólido. Hacia arriba te levanta; de costado te empuja.
- **Lava `l`**: mata al tocarla, **aunque tengas poder**.
- **Ácido `a`**: hace daño normal (con poder, pierdes el poder) y **te escupe hacia arriba**. La **bola de hielo lo congela** a su paso: se forma un puente que se puede cruzar y que se derrite a los 5 s (parpadea antes).

## Girar bloques

En el editor, **R** (o el botón ⟳) gira el pincel un cuarto de vuelta; los íconos de la barra muestran la orientación.
Se pueden girar:

- **Plataforma atravesable `=`**: sólo es sólida del lado de la tabla. Arriba = normal; 180° = sostiene con gravedad invertida; de costado = **puerta de un solo sentido**.
- **Pinchos `^`**: la zona que hace daño gira con ellos (en el techo, en paredes...).
- **Resorte `s`**: impulsa desde su cara. De costado lanza horizontalmente.

La rotación se guarda en una segunda grilla (`rot`, dígitos 0-3) que sólo se incluye si hay algo girado, así los enlaces siguen cortos. Para hacer girable otro tile: `rotates: true` en `TILES`.

## Arquitectura (hacer más escribiendo menos)

```
server.js          servidor: archivos del juego + salas (crear, unirse, lista pública, reenvío de mensajes)
Dockerfile         imagen para el servidor (compose.yaml para levantarla con un comando)
src/
  main.js            bucle de paso fijo (60 Hz) + registro de escenas por nombre
  core/input.js      dispositivos → acciones (left, right, down, jump, dash, power, start)
  core/saves.js      partidas: ranuras, desbloqueo de mundos y récords
  core/storage.js    localStorage + codificar mundos en el enlace (deflate + base64url)
  core/dom.js        mini h() para la interfaz
  core/install.js    app instalable: service worker + botón Instalar (con manifest.webmanifest y sw.js)
  game/tiles.js      REGISTRO de tiles: propiedades + comportamiento (onStand) + dibujo
  game/entities.js   REGISTRO de entidades: create / update / touch / draw
  game/powers.js     REGISTRO de poderes recogibles (fuego, hielo, luna)
  game/abilities.js  habilidades como componentes (Strategy): run, jump, wallJump, doubleJump, glide, dash, groundPound
  game/player.js     personajes = datos (stats + lista de habilidades)
  game/physics.js    AABB contra la grilla, plataformas atravesables, pararse sobre otros jugadores
  game/world.js      reglas de la partida (morir, checkpoint, meta, bloques frágiles)
  game/camera.js     cámara compartida que se aleja para encuadrar a todos
  scenes/            menú y partidas, elegir mundo, sala de jugadores, juego y editor
  net/net.js         conexión al servidor de salas; usa la conexión directa cuando la hay
  net/peer.js        conexión directa con otra máquina (WebRTC, misma red)
  net/session.js     sesión de sala: lista de jugadores, estados de invitados, efectos del anfitrión
  net/guest.js       predicción local: el invitado simula a sus personajes
  net/sync.js        foto del mundo (anfitrión → invitados) y cómo aplicarla
  net/interp.js      interpolación: dibujar suave lo que llega por red
  scenes/online.js   crear/unirse a salas · room.js sala en línea · netplay.js juego del invitado
  worlds.js          mundos incluidos (mismo formato ASCII que el editor)
```

- **Tile nuevo:** una entrada en `TILES`. El editor y el juego lo toman solos.
- **Habilidad nueva:** una entrada en `ABILITIES`, que después se agrega a un personaje o a un orbe.
- **Personaje nuevo:** un objeto en `CHARACTERS`.
- El renderizado está separado de la lógica, así que se puede cambiar por Three.js, PixiJS o sprites sin tocar la física.

## App instalable

PMaker se puede instalar como app (PWA): queda con su ícono en el inicio, pasa a pantalla completa en horizontal al primer toque y **funciona sin internet** (todo menos el modo en línea).

- **Android / Chrome / Edge:** botón **📲 Instalar app** en el menú (o "Instalar" en la barra de direcciones).
- **iPhone / iPad (Safari):** Compartir ⬆ → "Agregar a inicio" (el botón del menú lo explica).
- Requiere **HTTPS** (o `localhost`). Con Docker, pon el servidor detrás de un proxy con HTTPS (ver arriba); por `http://IP:8000` el juego anda pero no se puede instalar.

- La pantalla completa y la orientación se piden desde el juego y **no** en el manifest: en algunos Android (Xiaomi) una app que las fuerza en el manifest se cierra al abrirla.
- Si el servidor no responde en 3 s, la app abre con la versión guardada en vez de quedarse en blanco.
- Después de actualizar el manifest, Android tarda en actualizar la app instalada: lo más rápido es desinstalarla e instalarla de nuevo.

Archivos: `manifest.webmanifest` (nombre, colores, íconos), `sw.js` (service worker: red primero y, sin conexión, la última versión guardada) y `src/core/install.js` (registro y botón). Los íconos se generan con `node scripts/make-icons.js`. Si cambias el dibujo, vuelve a correrlo.

## Camino a celular

1. Ya funciona en el navegador del celular con controles táctiles. La cámara encuadra al personaje en la zona que no tapan los botones (se miden de los botones reales de `index.html`); con el celular vertical, donde no queda espacio, usa toda la pantalla.
2. Para publicarlo en las tiendas: envolverlo con Capacitor (el mismo código, como app nativa).
3. En línea ya funciona con el servidor de salas; en el celular basta con abrir la URL del servidor.
# plataforma-multiplayer
