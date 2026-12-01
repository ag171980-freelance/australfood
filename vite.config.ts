import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * En producción, /api/contacto es una función de Netlify
 * (netlify/functions/contacto.mts). En desarrollo, Vite la ejecuta acá con el
 * mismo código, así el formulario se prueba con `npm run dev` sin PHP, sin
 * Apache y sin el CLI de Netlify. Las variables (TELEGRAM_TOKEN,
 * TELEGRAM_CHAT) salen del .env de la raíz.
 */
function funcionesLocales(env: Record<string, string>): Plugin {
  return {
    name: 'funciones-netlify-locales',
    configureServer(server) {
      for (const clave of ['TELEGRAM_TOKEN', 'TELEGRAM_CHAT']) {
        if (env[clave]) process.env[clave] = env[clave]
      }
      server.middlewares.use('/api/contacto', async (req, res) => {
        try {
          const { default: contacto } = await server.ssrLoadModule('/netlify/functions/contacto.mts')
          const partes: Buffer[] = []
          for await (const parte of req) partes.push(parte as Buffer)
          const pedido = new Request('http://localhost/api/contacto', {
            method: req.method,
            headers: { 'Content-Type': String(req.headers['content-type'] ?? '') },
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(partes),
          })
          const respuesta: Response = await contacto(pedido)
          res.statusCode = respuesta.status
          respuesta.headers.forEach((valor, nombre) => res.setHeader(nombre, valor))
          res.end(await respuesta.text())
        } catch (e) {
          server.config.logger.error(`contacto: ${String(e)}`)
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ ok: false, error: 'Falló la función de contacto. Mirá la terminal de Vite.' }))
        }
      })
    },
  }
}

// base: './' para que el build funcione servido desde cualquier carpeta.
export default defineConfig(({ mode }) => ({
  plugins: [react(), funcionesLocales(loadEnv(mode, process.cwd(), 'TELEGRAM_'))],
  base: './',
  server: {
    port: 5173,
    open: true,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',

    /* Dos páginas y no una sola aplicación con router: la landing y el demo
       no comparten nada más que los tokens, y así el visitante que entra a
       leer no se baja el demo entero. En el servidor son dos carpetas, sin
       necesidad de reescribir rutas. */
    rollupOptions: {
      input: {
        principal: 'index.html',
        demo: 'demo/index.html',
      },
    },
  },
}))
