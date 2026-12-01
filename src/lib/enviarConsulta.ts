import type { PlanId } from '../data/contenido'

export type Consulta = {
  /** Nombre completo, en un solo campo. */
  nombre: string
  email: string
  whatsapp: string
  plan: PlanId
  mensaje: string
}

/* La función de Netlify (netlify/functions/contacto.mts). En desarrollo la
   ejecuta Vite con el mismo código; ver vite.config.ts. */
const ENDPOINT = 'api/contacto'

/** Error con un texto ya listo para mostrarle a la persona. */
export class ErrorDeEnvio extends Error {}

export async function enviarConsulta(datos: Consulta): Promise<void> {
  let respuesta: Response

  try {
    respuesta = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
    })
  } catch {
    throw new ErrorDeEnvio('No pudimos conectarnos. Revisá tu conexión y probá de nuevo.')
  }

  /* El endpoint contesta JSON siempre. Si no se puede parsear es que algo
     devolvió HTML (una página de error del hosting, por ejemplo): se
     informa como falla del servidor y no como un éxito silencioso. */
  let cuerpo: { ok?: boolean; error?: string } = {}
  try {
    cuerpo = await respuesta.json()
  } catch {
    throw new ErrorDeEnvio('El servidor respondió de una forma inesperada. Probá más tarde.')
  }

  if (!respuesta.ok || !cuerpo.ok) {
    throw new ErrorDeEnvio(cuerpo.error || 'No pudimos enviar la consulta. Probá más tarde.')
  }
}
