# Austral Menú — Landing

Landing page de Austral Menú: menú digital, cobro con Mercado Pago y un panel de
administración donde entran los pedidos, para casas de comida chicas.

Vite 5 + React 18 + TypeScript, con CSS Modules. Sin dependencias de UI.

Está publicada en Netlify: **australmenu.netlify.app**. Netlify construye el sitio
con `netlify.toml` y el formulario de contacto corre como una función de Netlify
(ver "El formulario de contacto").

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
| Bot de Telegram del formulario | Variables `TELEGRAM_TOKEN` y `TELEGRAM_CHAT` en Netlify, y en `.env` para desarrollo |

La sección de testimonios muestra un aviso rojo en pantalla a propósito, para que
nadie publique la página con citas inventadas. Completala con clientes reales o
sacá `<Testimonios />` de `src/App.tsx`.

Los precios salen de un solo lugar: `src/data/contenido.ts` → `MENSUAL`. El anual,
el ahorro y el porcentaje de descuento se calculan desde ahí, y la sección de
comparación y el formulario leen el mismo valor.

---

## El formulario de contacto

Los tres botones de la sección de precios no abren WhatsApp: bajan a `#contacto`
y dejan el plan ya elegido en el `select`. El formulario pide nombre completo,
email, WhatsApp, plan y un mensaje opcional, y postea a una **función de Netlify**
que te avisa por Telegram. Después vos contestás por WhatsApp.

```
Precios  ──clic en un plan──▶  #contacto
                                  │  fetch POST /api/contacto (JSON)
                                  ▼
                 netlify/functions/contacto.mts
                                  │  Bot API de Telegram
                                  ▼
                        tu chat de Telegram
```

La función valida todo de nuevo (la validación del navegador es una cortesía, no
una defensa) y arma un mensaje con el plan, los datos y un link para abrir el
chat de WhatsApp de la persona. Si Telegram no acepta el aviso, responde `502` y
la página lo muestra en rojo debajo del botón en vez de fingir que se envió. La
consulta queda igual en el log de la función, en Netlify → Logs → Functions, para
no perder el contacto.

### Configurar el bot en Netlify

El token y el chat **no van en el repo**. Se cargan en Netlify, en
**Site configuration → Environment variables**:

| Variable | Qué es |
| --- | --- |
| `TELEGRAM_TOKEN` | El token del bot. En Telegram, @BotFather → `/newbot` |
| `TELEGRAM_CHAT` | Tu chat con el bot. Escribile algo y abrí `https://api.telegram.org/bot<TOKEN>/getUpdates`: es el `chat.id` |

Después de cargarlas hay que volver a publicar (Deploys → Trigger deploy) para
que la función las tome.

### En desarrollo

`npm run dev` ejecuta la misma función: `vite.config.ts` atiende `/api/contacto`
con `netlify/functions/contacto.mts`, sin PHP y sin el CLI de Netlify. Las
variables salen de un `.env` en la raíz, que no se versiona:

```
TELEGRAM_TOKEN=…
TELEGRAM_CHAT=…
```

Sin `.env`, el formulario responde el error de envío, y en la terminal de Vite
se ve que faltan las variables.

---

## Estructura

```
index.html         · la landing
demo/index.html    · el demo, que es la otra página del sitio
netlify.toml       · build y funciones de Netlify
netlify/functions/
  contacto.mts     · el formulario de contacto (aviso por Telegram)

src/
  data/
    menu.ts        · menú del local de demostración
    contenido.ts   · precios, textos, FAQ, testimonios
  lib/
    formato.ts     · formato de pesos argentinos
    useReveal.ts   · revelado al entrar en viewport
    useImpresion.ts· revelado línea por línea de la comanda
    enviarConsulta.ts· POST del formulario a api/contacto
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

## Lo que sigue: la API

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
