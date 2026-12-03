import * as db from '../db';
import type { Numerico } from '../tipos';
import { ALLOWED_VARIEDADES, unoDe } from '../validacion';
export interface Facturacion {
  facturado: Numerico;
  pedidos: Numerico;
}

export interface ProductoMasVendido {
  id: number;
  nombre: string;
  tipo: string;
  unidades: Numerico;
}

export interface VentaPorVariedad {
  variedad: string | null;
  nombre: string;
  unidades: Numerico;
  total: Numerico;
}

/**
 * Servicio de reportes.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Inyección SQL (OWASP A03:2021)
 * -----------------------------------------------------------------------------
 * El reporte de ventas por origen concatena el origen recibido en la consulta.
 * Es el punto ideal para observar un UNION: el atacante puede elegir qué
 * columnas devuelve la consulta y terminar leyendo tablas que la app
 * nunca debería exponer (por ejemplo, la tabla de usuarios).
 *
 * Corrección: parametrizar la consulta y validar el origen contra una lista
 * blanca (Brasil / Colombia / Etiopía).
 * -----------------------------------------------------------------------------
 */

/** Facturación total: suma de los totales de todos los pedidos. */
export async function facturacion(): Promise<Facturacion> {
  const { rows } = await db.query<Facturacion>(
    'SELECT COALESCE(SUM(total), 0) AS facturado, COUNT(*) AS pedidos FROM pedidos'
  );
  return rows[0];
}

/** Cantidad vendida por producto, agrupada por tipo. */
export async function cantidadVendidaPorTipo(): Promise<Record<string, number>> {
  const { rows } = await db.query<{ tipo: string; unidades: Numerico }>(
    `SELECT pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.tipo
      ORDER BY unidades DESC`
  );
  const resultado: Record<string, number> = {};
  for (const fila of rows) {
    resultado[fila.tipo] = Number(fila.unidades);
  }
  return resultado;
}

/** Producto más vendido. */
export async function masVendido(): Promise<ProductoMasVendido | null> {
  const { rows } = await db.query<ProductoMasVendido>(
    `SELECT pr.id, pr.nombre, pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.id, pr.nombre, pr.tipo
      ORDER BY unidades DESC
      LIMIT 1`
  );
  return rows[0] || null;
}

/** Ventas por origen (variedad). */
export async function ventasPorVariedad(variedad: string): Promise<VentaPorVariedad[]> {
  const variedadValida = unoDe(variedad, ALLOWED_VARIEDADES, 'variedad');

  const { rows } = await db.query<VentaPorVariedad>(
    `SELECT pr.variedad, pr.nombre, SUM(pi.cantidad) AS unidades,
            SUM(pi.cantidad * pi.precio_unitario) AS total
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.variedad, pr.nombre
     HAVING pr.variedad = $1`,
    [variedadValida]
  );
  return rows;
}

/** Ticket promedio por pedido. */
export async function ticketPromedio(): Promise<{ promedio: Numerico }> {
  const { rows } = await db.query<{ promedio: Numerico }>(
    'SELECT COALESCE(AVG(total), 0) AS promedio FROM pedidos'
  );
  return rows[0];
}

export interface ReportePorOrigen {
  origen: string;
  unidades: number;
  facturado: number;
}

/** Reporte de ventas agrupadas por origen y filtradas por fecha. */
export async function reportePorOrigen(
  desde?: string | null,
  hasta?: string | null
): Promise<ReportePorOrigen[]> {
  const validarFecha = (valor: string | null | undefined, campo: string) => {
    if (valor == null) return null;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
      throw new Error(`${campo} debe tener formato YYYY-MM-DD.`);
    }

    const fecha = new Date(`${valor}T00:00:00.000Z`);

    if (
      Number.isNaN(fecha.getTime()) ||
      fecha.toISOString().slice(0, 10) !== valor
    ) {
      throw new Error(`${campo} no es una fecha válida.`);
    }

    return valor;
  };

  const fechaDesde = validarFecha(desde, 'desde');
  const fechaHasta = validarFecha(hasta, 'hasta');

  if (fechaDesde && fechaHasta && fechaDesde > fechaHasta) {
    throw new Error('La fecha desde no puede ser posterior a hasta.');
  }

  const { rows } = await db.query<{
    origen: string;
    unidades: Numerico;
    facturado: Numerico;
  }>(
    `SELECT pr.variedad AS origen,
            COALESCE(SUM(pi.cantidad), 0) AS unidades,
            COALESCE(SUM(pi.cantidad * pi.precio_unitario), 0) AS facturado
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
       JOIN pedidos pe ON pe.id = pi.pedido_id
      WHERE pr.variedad IS NOT NULL
        AND ($1::date IS NULL OR pe.creado_en >= $1::date)
        AND ($2::date IS NULL OR pe.creado_en < ($2::date + INTERVAL '1 day'))
      GROUP BY pr.variedad
      ORDER BY pr.variedad`,
    [fechaDesde, fechaHasta]
  );

  return rows.map((fila) => ({
    origen: fila.origen,
    unidades: Number(fila.unidades),
    facturado: Number(fila.facturado),
  }));
}
