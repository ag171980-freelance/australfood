/**
 * Recibe el formulario de contacto de la landing y avisa por Telegram.
 *
 * Corre como función de Netlify en /api/contacto. En desarrollo la ejecuta
 * Vite con el mismo código (ver vite.config.ts), así que no hace falta el
 * CLI de Netlify para probarla.
 *
 * El token del bot y el chat vienen de variables de entorno:
 *   TELEGRAM_TOKEN y TELEGRAM_CHAT
 * En Netlify se cargan en Site configuration → Environment variables; en tu
 * máquina, en un archivo .env (no se versiona). Ver README, "El formulario
 * de contacto".
 *
 * La validación se repite acá entera: la del navegador es una cortesía para
 * la persona, no una defensa. Cualquiera puede postear a este endpoint.
 */

/* Sin @types/node en el proyecto: alcanza con declarar lo que se usa. */
declare const process: { env: Record<string, string | undefined> }

/** Los mismos ids que exporta PLANES en src/data/contenido.ts. */
const PLANES: Record<string, string> = {
  mensual: 'Plan mensual',
  anual: 'Plan anual',
  unico: 'Pago único',
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function responder(codigo: number, cuerpo: Record<string, unknown>): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: codigo,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

/** Escapa texto de la persona para el modo HTML de Telegram. */
const h = (v: string) =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

async function avisarTelegram(html: string): Promise<boolean> {
  const token = process.env.TELEGRAM_TOKEN ?? ''
  const chat = process.env.TELEGRAM_CHAT ?? ''
  if (!token || !chat) {
    console.error('contacto: faltan TELEGRAM_TOKEN o TELEGRAM_CHAT en las variables de entorno')
    return false
  }
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: html, parse_mode: 'HTML', disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5000),
    })
    const datos = (await r.json().catch(() => null)) as { ok?: boolean; description?: string } | null
    if (datos?.ok === true) return true
    console.error('contacto: Telegram no aceptó el aviso:', datos?.description ?? r.status)
    return false
  } catch (e) {
    console.error('contacto: no se pudo hablar con Telegram:', e)
    return false
  }
}

export default async function contacto(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return responder(405, { ok: false, error: 'Método no permitido.' })
  }

  let datos: Record<string, unknown>
  try {
    const crudo = await req.json()
    if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) throw new Error()
    datos = crudo as Record<string, unknown>
  } catch {
    return responder(400, { ok: false, error: 'No pudimos leer el formulario.' })
  }

  const campo = (n: string) => (typeof datos[n] === 'string' ? (datos[n] as string).trim() : '')
  const nombre = campo('nombre')
  const email = campo('email')
  const whatsapp = campo('whatsapp')
  const plan = campo('plan')
  const mensaje = campo('mensaje')

  /* --- Validación --------------------------------------------------------- */
  const errores: string[] = []
  if (nombre.length < 2 || nombre.length > 120) errores.push('nombre')
  if (!EMAIL.test(email) || email.length > 160) errores.push('email')
  const digitos = whatsapp.replace(/\D/g, '')
  if (digitos.length < 8 || digitos.length > 15) errores.push('whatsapp')
  if (!(plan in PLANES)) errores.push('plan')
  if (mensaje.length > 2000) errores.push('mensaje')

  if (errores.length > 0) {
    return responder(422, {
      ok: false,
      error: 'Revisá los datos: hay algún campo incompleto o mal cargado.',
      campos: errores,
    })
  }

  /* --- Envío -------------------------------------------------------------- */
  const aviso = [
    `<b>Nueva consulta · ${h(PLANES[plan])}</b>`,
    '',
    h(nombre.replace(/[\r\n]+/g, ' ')),
    h(email),
    `WhatsApp: ${h(whatsapp)} · <a href="https://wa.me/${digitos}">abrir chat</a>`,
    '',
    mensaje === '' ? '<i>(sin mensaje)</i>' : h(mensaje),
  ].join('\n')

  if (!(await avisarTelegram(aviso))) {
    /* Queda en el log de la función (Netlify → Logs → Functions) para no
       perder el contacto si Telegram falla. */
    console.error('contacto: consulta sin avisar:', JSON.stringify({ nombre, email, whatsapp, plan, mensaje }))
    return responder(502, {
      ok: false,
      error: 'No nos llegó tu consulta. Escribinos por WhatsApp o probá de nuevo en un rato.',
    })
  }

  return responder(200, { ok: true })
}

/* Netlify la publica en esta ruta, sin redirecciones aparte. */
export const config = { path: '/api/contacto' }
