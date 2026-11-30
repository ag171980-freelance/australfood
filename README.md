# Austral Menú — Landing

Landing page de Austral Menú: menú digital, cobro con Mercado Pago y un panel de
administración donde entran los pedidos, para casas de comida chicas.

Vite 5 + React 18 + TypeScript, con CSS Modules. Sin dependencias de UI.

---

## Arrancar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # sale a dist/
npm run preview  # sirve el build
```

### Node

El proyecto corre con **node 18.17.0** (`nvm use 18.17.0`). Es la versión que soporta
Vite 5; Vite 6+ pide node ≥ 20.19.

> Si `npm` tira `Cannot find module '@npmcli/config'`, es porque nvm-windows extrajo
> npm sin symlinks y los workspaces internos quedaron como archivos de texto. Se
> arregla reemplazando esos archivos por junctions hacia `npm/workspaces/*`.

---

## Antes de publicar

Hay dos cosas cargadas con valores de relleno:

| Qué | Dónde |
| --- | --- |
| Email de contacto | `src/data/contenido.ts` → `CONTACTO.email`. El dominio australmenu.com.ar todavía no está registrado |
| Testimonios | `src/data/contenido.ts` → `TESTIMONIOS` |
| Casilla que recibe el formulario | `public/api/contacto.php` → `DESTINO` y `REMITENTE` |
| Bot de Telegram | `public/api/config.php` (no versionado; ver `config.ejemplo.php`) |

**Las consultas guardadas.** `contacto.php` deja una copia de cada consulta en
`consultas.log`, en la misma carpeta que se publica. Esa carpeta lleva un
`.htaccess` que bloquea cualquier `.log`, y de eso depende que el archivo no
quede a la vista: con nombre, mail, WhatsApp y mensaje de todos los que
escribieron. Dos cosas que hay que comprobar en el servidor de verdad:

1. Que el hosting permita `.htaccess` (`AllowOverride`). Pedir
   `tu-dominio/api/consultas.log` tiene que devolver 403, no el archivo.
2. Si el servidor no es Apache, la regla no corre y hay que portarla. En
   nginx: `location ~ \.log$ { deny all; }`.

La sección de testimonios muestra un aviso rojo en pantalla a propósito, para que
nadie publique la página con citas inventadas. Completala con clientes reales o
sacá `<Testimonios />` de `src/App.tsx`.

Los precios salen de un solo lugar: `src/data/contenido.ts` → `MENSUAL`. El anual,
el ahorro y el porcentaje de descuento se calculan desde ahí, y la sección de
comparación y el formulario leen el mismo valor.

---

## El formulario de contacto

Los tres botones de la sección de precios no abren WhatsApp: bajan a `#contacto`
y dejan el plan ya elegido en el `select`. El formulario postea a un endpoint PHP
que manda el mail y después vos contestás por WhatsApp.

```
Precios  ──clic en un plan──▶  #contacto
                                  │  fetch POST (JSON)
                                  ▼
                       public/api/contacto.php
                                  │  mail()
                                  ▼
                            tu casilla
```

**Antes de que funcione hay que hacer dos cosas.**

1. En `public/api/contacto.php`, poner la casilla real en `DESTINO`. El `REMITENTE`
   tiene que ser una dirección del dominio desde el que se envía: si va el mail de
   quien completa el formulario, los servidores lo tratan como remitente falsificado
   y termina en spam.

2. Dejar el SMTP andando. En XAMPP sobre Windows `mail()` no envía nada hasta que
   se configura `php.ini` (`[mail function]` → `sendmail_path`) y `sendmail.ini` con
   un servidor real. Con Gmail hace falta una *clave de aplicación*, no la contraseña
   de la cuenta. En un hosting compartido suele venir configurado de fábrica.

### Aviso por Telegram

Además del mail, cada consulta llega como mensaje de un bot de Telegram, con un
link para abrir el chat de WhatsApp de la persona. Alcanza con que salga por
Telegram **o** por mail para que el formulario la dé por recibida, así que
Telegram solo ya alcanza aunque el SMTP no esté configurado.

El token y el chat van en `public/api/config.php`, que no se versiona y que el
`.htaccess` bloquea. Para armarlo, copiá `config.ejemplo.php` y completalo:

1. En Telegram, @BotFather → `/newbot`. Te da el token.
2. Escribile algo al bot y abrí `https://api.telegram.org/bot<TOKEN>/getUpdates`:
   el `chat.id` es el número que va en `TELEGRAM_CHAT`.

Si `config.php` no está, el endpoint sigue andando sólo por mail. Al publicar,
subí `config.php` a mano al servidor: como está en `public/`, `npm run build` lo
copia a `dist/api/` si existe en tu máquina.

Si ningún aviso sale, el endpoint responde `502` con un mensaje claro, y la página lo
muestra en rojo debajo del botón en vez de fingir que se envió.

Cada consulta se guarda además en `public/api/consultas.log` **antes** de intentar
el envío, así un SMTP mal configurado no hace perder el contacto. Ese archivo no se
versiona ni se copia al build.

### En desarrollo

Vite no ejecuta PHP. `vite.config.ts` manda `/api` por proxy a Apache, así que para
probar el formulario con `npm run dev` **tiene que estar levantado el Apache de
XAMPP**. El proxy apunta a `http://127.0.0.1/australfood-landing/public`: esa ruta
tiene que coincidir con el nombre real de la carpeta dentro de `htdocs`, así que si
la renombrás o la movés, actualizá el `target` en `vite.config.ts`.

Va `127.0.0.1` y no `localhost` a propósito. Node resuelve `localhost` a `::1`
primero y Apache escucha en IPv4, así que con el nombre el proxy muere en
`ECONNREFUSED ::1:80`.

En el build no hay nada que configurar: `public/` se copia tal cual, así que
`dist/index.html` y `dist/api/` quedan hermanos y el `fetch` relativo da en el blanco.

---

## Estructura

```
index.html         · la landing
demo/index.html    · el demo, que es la otra página del sitio

src/
  data/
    menu.ts        · menú del local de demostración
    contenido.ts   · precios, textos, FAQ, testimonios
  lib/
    formato.ts     · formato de pesos argentinos
    useReveal.ts   · revelado al entrar en viewport
    useImpresion.ts· revelado línea por línea de la comanda
    enviarConsulta.ts· POST del formulario a api/contacto.php
  components/
    ui/            · Boton, Seccion, Ticket (el papel de comanda)
    Nav · Hero · Problema · ComoFunciona · InvitacionDemo
    Incluye · Comparativa · Precios · Preguntas · Contacto · Cierre
  demo/
    DemoApp.tsx    · el tablero: los dos lados del mostrador
    estado/pedido.ts· el circuito del pedido y las cuentas
    cliente/       · carta, ficha, comanda, datos, pago, seguimiento
    local/Panel.tsx· el panel donde entran los pedidos
    tour/          · el recorrido guiado y sus pasos
  styles/
    tokens.css     · el sistema de diseño entero
    global.css     · reset y utilidades
```

---

## El demo

Vive en `/demo/` y es una segunda página, no una ruta de la landing: son dos
entradas del mismo build (`vite.config.ts` → `rollupOptions.input`). Así el
visitante que entra a leer no se baja el demo, y en el servidor son dos
carpetas, sin necesidad de reescribir rutas.

Muestra **un pedido de punta a punta y de los dos lados**: a la izquierda el
celular del cliente (carta, ficha del plato, comanda, datos, pago y
seguimiento) y a la derecha el panel del local, donde el pedido entra ya
cobrado y se empuja de estado. Lo que pasa de un lado aparece del otro.

Dos cosas que conviene saber antes de tocarlo:

- **No hay backend.** Todo vive en memoria: es una demostración, no el
  producto. El pedido del visitante no se guarda ni se le cobra a nadie, y eso
  se dice en pantalla. Cuando exista la API, lo que cambia es de dónde salen
  los datos, no la forma que tienen (`src/demo/estado/pedido.ts`).
- **La carta sale de `src/data/menu.ts`**, la misma que usa la landing. Los
  precios del demo y los de la página no se pueden contradecir porque son el
  mismo archivo.

El recorrido guiado arranca solo la primera vez y se puede volver a ver desde
la barra de arriba. Los pasos están en `src/demo/tour/pasos.ts`: cada uno dice
qué señala y, si hace falta, deja el demo en la escena que explica.

---

## El sistema de diseño

Todo sale de un solo objeto: **la comanda de cocina**.

- **Color** — papel térmico (`--papel`), tinta (`--tinta`), el rojo del pinche del riel
  (`--pinche`) y el verde del sello (`--pagado`). El verde se usa *solamente* para
  estados de confirmación, nunca de adorno.
- **Tipografía** — Big Shoulders Display para los títulos (condensada, industrial),
  Archivo para el cuerpo, IBM Plex Mono para precios, horas y todo lo que sea dato.
- **Estructura** — de una secuencia se afirma sólo lo que se sabe. `PROBLEMAS` marca
  sus cuatro momentos con **horas** (20:10 a 23:55) porque es una escena, no una
  medición: las horas cuentan que la noche se hace larga. `PASOS`, en cambio, va
  **numerado y sin horas ni duraciones**. Cuánto tarda un cliente en mirar la carta,
  decidirse y pagar no lo sabemos, y ponerle un número exacto sería inventar un dato
  y presentarlo como medido. Que el sistema acorta el ida y vuelta se dice con
  palabras; con cifras no, hasta que haya con qué respaldarlas.
- **Movimiento** — imita mecánica de impresora: avanza a saltos, no flota. Se concentra
  en la demo y casi no aparece en el resto.
- **Sin esquinas redondeadas** salvo el mínimo de botones y chips: el papel se corta,
  no se redondea.

Los tokens están todos en `src/styles/tokens.css`. Cambiar un color ahí lo cambia en
toda la página.

---

## Lo que sigue: la API en PHP

`src/data/` está aislado a propósito. Cuando exista el backend:

- `menu.ts` se reemplaza por un `fetch` a `/api/locales/:slug/menu`. Los tipos
  `Plato`, `Categoria` y `CategoriaId` ya tienen la forma de la respuesta esperada.
- La demo interactiva vive en `/demo` (hoy sólo la invitación, en `InvitacionDemo.tsx`).
  Ahí va la llamada real a la preferencia de Mercado Pago, donde hoy iría un `setTimeout`.
- El panel de administración es una aplicación aparte, no parte de esta landing. La
  landing sólo lo describe y lo vende. El pedido que hoy se arma en el front de demo
  es el mismo payload que después escribe el backend en la cola del panel.

---

## Accesibilidad

- Responsive hasta 320 px.
- Foco de teclado visible en todos los interactivos, con color adaptado sobre fondo oscuro.
- `prefers-reduced-motion` respetado: la comanda aparece completa, sin animación de impresión.
- Enlace de salto al contenido como primer tabulable.
- La demo tiene una sola región `role="status"` con un resumen corto, en vez de releer
  la comanda entera en cada cambio.
