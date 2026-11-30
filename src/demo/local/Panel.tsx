import { useMemo, useState } from 'react'
import { PLATOS } from '../../data/menu'
import { formatoPesos } from '../../lib/formato'
import { useImpresion } from '../../lib/useImpresion'
import {
  ACCION_ESTADO,
  CERRADOS_PREVIOS,
  DIAS_CERRADOS,
  ESTADOS,
  NOMBRE_ESTADO,
  SALIERON_HOY,
  VENDIDO_PREVIO,
  type EstadoPedido,
  type Pedido,
} from '../estado/pedido'
import css from './Panel.module.css'

type Props = {
  pedidos: Pedido[]
  /** El número del pedido que hizo el visitante, para resaltarlo. */
  mio: number | null
  onMover: (numero: number, estado: EstadoPedido) => void
}

type Vista = 'curso' | 'historial'

const nombreDe = (platoId: string) => PLATOS.find((p) => p.id === platoId)?.nombre ?? platoId

/**
 * El panel del local. Dos vistas, como el panel de verdad: lo que hay que
 * preparar ahora y lo que ya pasó. La primera es la pantalla que mira la
 * cocina, por eso lo primero es el pedido y no un gráfico.
 */
export function Panel({ pedidos, mio, onMover }: Props) {
  const [vista, setVista] = useState<Vista>('curso')

  const enCurso = pedidos.filter((p) => p.estado !== 'entregado')
  const entregados = pedidos.filter((p) => p.estado === 'entregado')

  const cobrado = useMemo(
    () => VENDIDO_PREVIO + pedidos.reduce((suma, p) => suma + p.total, 0),
    [pedidos],
  )

  const porEstado = (estado: EstadoPedido) => pedidos.filter((p) => p.estado === estado).length

  return (
    <div className={css.panel} data-tour="panel">
      <header className={css.cabecera}>
        <p className={css.titulo}>Pedidos</p>
        <p className={css.local}>Bodegón Santa Rita · abierto</p>
      </header>

      <div className={css.pestanas} role="tablist" aria-label="Vistas del panel">
        <button
          type="button"
          role="tab"
          aria-selected={vista === 'curso'}
          className={[css.pestana, vista === 'curso' && css.pestanaActiva].filter(Boolean).join(' ')}
          onClick={() => setVista('curso')}
        >
          En curso
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vista === 'historial'}
          className={[css.pestana, vista === 'historial' && css.pestanaActiva]
            .filter(Boolean)
            .join(' ')}
          onClick={() => setVista('historial')}
        >
          Historial
        </button>
      </div>

      {vista === 'curso' ? (
        <>
          <dl className={css.cuenta} data-tour="dia">
            <div>
              <dt>Cobrado hoy</dt>
              <dd className={css.cuentaPlata}>{formatoPesos(cobrado)}</dd>
            </div>
            <div>
              <dt>Pedidos</dt>
              <dd>{pedidos.length + CERRADOS_PREVIOS}</dd>
            </div>
            <div>
              <dt>En curso</dt>
              <dd>{enCurso.length}</dd>
            </div>
          </dl>

          <div className={css.semaforo}>
            {ESTADOS.filter((e) => e !== 'entregado').map((estado) => (
              <span
                key={estado}
                className={css.semaforoItem}
                data-estado={estado}
                data-hay={porEstado(estado) > 0 ? 'si' : 'no'}
              >
                {NOMBRE_ESTADO[estado].local}
                <b>{porEstado(estado)}</b>
              </span>
            ))}
          </div>

          <div className={css.lista} data-tour="lista">
            {enCurso.length === 0 && (
              <p className={css.vacio}>
                No hay pedidos en curso. Armá uno desde el celular del cliente y miralo caer acá.
              </p>
            )}

            {enCurso.map((pedido) => (
              <Comanda
                key={pedido.numero}
                pedido={pedido}
                propio={pedido.numero === mio}
                onMover={onMover}
              />
            ))}

            {entregados.length > 0 && (
              <div className={css.cerrados}>
                <p className={css.cerradosTitulo}>Cerrados</p>
                {entregados.map((pedido) => (
                  <p key={pedido.numero} className={css.cerradoFila}>
                    <span>
                      #{pedido.numero} · {pedido.cliente.nombre}
                    </span>
                    <span>{formatoPesos(pedido.total)}</span>
                  </p>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <Historial pedidos={pedidos} cobradoHoy={cobrado} />
      )}
    </div>
  )
}

/* --- Historial ----------------------------------------------------------- */

/**
 * Lo que ya pasó, por día: lo cobrado, cuántos pedidos salieron y qué se
 * pidió más. El día de hoy no está escrito en ningún lado: se arma con los
 * pedidos que ya estaban cerrados más los que entren mientras alguien mira
 * el demo, así que el ranking se mueve si pedís tres milanesas.
 */
function Historial({ pedidos, cobradoHoy }: { pedidos: Pedido[]; cobradoHoy: number }) {
  const [dia, setDia] = useState('hoy')

  const topHoy = useMemo(() => {
    const cuenta = new Map<string, number>()
    for (const s of SALIERON_HOY) cuenta.set(s.platoId, s.cantidad)
    for (const p of pedidos) {
      for (const l of p.lineas) {
        cuenta.set(l.platoId, (cuenta.get(l.platoId) ?? 0) + l.cantidad)
      }
    }
    return [...cuenta]
      .map(([platoId, cantidad]) => ({ platoId, cantidad }))
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, 5)
  }, [pedidos])

  const cerrado = DIAS_CERRADOS.find((d) => d.id === dia)

  const datos = cerrado
    ? {
        etiqueta: `${cerrado.etiqueta}, ${cerrado.fecha}`,
        vendido: cerrado.vendido,
        pedidos: cerrado.pedidos,
        top: cerrado.top,
      }
    : {
        etiqueta: 'Hoy, en curso',
        vendido: cobradoHoy,
        pedidos: pedidos.length + CERRADOS_PREVIOS,
        top: topHoy,
      }

  const tope = Math.max(...datos.top.map((t) => t.cantidad), 1)

  return (
    <div className={css.historial}>
      <div className={css.dias} role="group" aria-label="Día">
        {[{ id: 'hoy', etiqueta: 'Hoy' }, ...DIAS_CERRADOS].map((d) => (
          <button
            key={d.id}
            type="button"
            className={[css.dia, dia === d.id && css.diaActivo].filter(Boolean).join(' ')}
            aria-pressed={dia === d.id}
            onClick={() => setDia(d.id)}
          >
            {d.etiqueta}
          </button>
        ))}
      </div>

      <dl className={css.cuenta} data-tour="dia">
        <div>
          <dt>Cobrado</dt>
          <dd className={css.cuentaPlata}>{formatoPesos(datos.vendido)}</dd>
        </div>
        <div>
          <dt>Pedidos</dt>
          <dd>{datos.pedidos}</dd>
        </div>
        <div>
          <dt>Día</dt>
          <dd className={css.cuentaDia}>{datos.etiqueta}</dd>
        </div>
      </dl>

      <section className={css.top}>
        <h3 className={css.topTitulo}>Lo más pedido</h3>

        <ol className={css.ranking}>
          {datos.top.map((t) => (
            <li key={t.platoId} className={css.rankingFila}>
              <span className={css.rankingPlato}>{nombreDe(t.platoId)}</span>
              {/* La barra es la misma cifra dibujada, así que no lleva su
                  propio rótulo ni queda sola: al lado va el número. */}
              <span className={css.barra} aria-hidden="true">
                <span style={{ width: `${(t.cantidad / tope) * 100}%` }} />
              </span>
              <span className={css.rankingCantidad}>{t.cantidad}</span>
            </li>
          ))}
        </ol>

        <p className={css.topPie}>
          Unidades vendidas. Con el historial a mano, reponer deja de ser a ojo.
        </p>
      </section>
    </div>
  )
}

/* --- Una comanda --------------------------------------------------------- */

function Comanda({
  pedido,
  propio,
  onMover,
}: {
  pedido: Pedido
  propio: boolean
  onMover: (numero: number, estado: EstadoPedido) => void
}) {
  /* El pedido del visitante se imprime renglón a renglón, como sale de la
     impresora de la cocina. Los que ya estaban salen enteros: no acaban de
     entrar. */
  const impresas = useImpresion(pedido.lineas.length, 140, propio)
  const visibles = propio ? pedido.lineas.slice(0, impresas) : pedido.lineas

  const siguiente = ESTADOS[ESTADOS.indexOf(pedido.estado) + 1]
  const accion = ACCION_ESTADO[pedido.estado]

  return (
    <article
      className={[css.comanda, propio && css.comandaPropia].filter(Boolean).join(' ')}
      data-tour={propio ? 'comandaPropia' : undefined}
    >
      <header className={css.comandaCabecera}>
        <span className={css.numero}>#{pedido.numero}</span>
        <span className={css.hora}>{pedido.hora}</span>
        <span className={css.estado} data-estado={pedido.estado}>
          {NOMBRE_ESTADO[pedido.estado].local}
        </span>
      </header>

      <p className={css.quien}>
        {pedido.cliente.nombre || 'Sin nombre'} · {pedido.cliente.whatsapp || 'sin teléfono'}
      </p>
      <p className={css.como}>
        {pedido.modo === 'envio' ? `Envío a ${pedido.cliente.direccion}` : 'Retira por el local'}
        {pedido.cliente.nota && ` · ${pedido.cliente.nota}`}
      </p>

      <ul className={css.lineas}>
        {visibles.map((linea) => (
          <li key={linea.key} className={css.linea}>
            <span className={css.cantidad}>{linea.cantidad}</span>
            <span className={css.plato}>
              {linea.nombre}
              {linea.nota && <em className={css.nota}>{linea.nota}</em>}
            </span>
            <span className={css.importe}>{formatoPesos(linea.precio * linea.cantidad)}</span>
          </li>
        ))}
      </ul>

      <footer className={css.comandaPie}>
        <p className={css.cobrado}>
          <span className={css.sello}>Pagado</span>
          {formatoPesos(pedido.total)}
        </p>

        {accion && siguiente && (
          <button
            type="button"
            className={css.avanzar}
            onClick={() => onMover(pedido.numero, siguiente)}
          >
            {accion}
          </button>
        )}
      </footer>
    </article>
  )
}
