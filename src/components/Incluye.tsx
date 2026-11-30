import { Seccion } from './ui/Seccion'
import { INCLUYE } from '../data/contenido'
import css from './Incluye.module.css'

/* Quemado y no papel: al sacar la sección de comisión, precios quedó pegada a
   esta y dos bloques del mismo color se leen como uno solo, con dos muescas
   donde se tocan las esquinas. La alternancia se arregla acá y abajo todo
   sigue igual. */
export function Incluye() {
  return (
    <Seccion id="incluye" fondo="quemado" titulo="Todo esto entra en la suscripción">
      {/* Bento de cinco celdas para cinco items: 3+3 arriba y 2+2+2 abajo, que
          son las seis columnas justas en las dos filas. La grilla tiene
          exactamente el contenido que hay, sin huecos. */}
      <ul className={css.bento}>
        {INCLUYE.map((i) => (
          <li
            key={i.titulo}
            className={css.celda}
            style={{ '--span': i.span } as React.CSSProperties}
          >
            <h3 className={css.titulo}>{i.titulo}</h3>
            <p className={css.texto}>{i.texto}</p>
          </li>
        ))}
      </ul>
    </Seccion>
  )
}
