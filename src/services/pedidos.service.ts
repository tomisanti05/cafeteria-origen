import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import type { Pedido, PedidoConItems, PedidoItem, Producto } from '../tipos';
import {
  ALLOWED_ESTADOS_PEDIDO,
  ErrorValidacion,
  arreglo,
  entero,
  texto,
  textoConFormato,
  unoDe,
} from '../validacion';

export interface ItemPedido {
  productoId: number;
  cantidad: number;
}

export interface NuevoPedido {
  mesa: string | null;
  cliente: string | null;
  items: ItemPedido[];
}

type Id = number | string;

export async function crear({ mesa, cliente, items }: NuevoPedido): Promise<PedidoConItems | null> {
  const mesaValida = mesa === null ? null : textoConFormato(mesa, 'mesa', 1, 10, /^[A-Za-z0-9 _-]+$/);
  const clienteValido = cliente === null ? null : texto(cliente, 'cliente', 2, 60);
  const itemsValidos = arreglo<unknown>(items, 'items', 1, 20);

  const filas: { productoId: number; cantidad: number; precioUnitario: number }[] = [];

  for (const item of itemsValidos) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new ErrorValidacion('Cada ítem del pedido debe ser un objeto.');
    }
    const { productoId, cantidad } = item as { productoId?: unknown; cantidad?: unknown };
    const productoIdValido = entero(productoId, 'productoId', 1, 2147483647);
    const cantidadValida = entero(cantidad, 'cantidad', 1, 99);

    const producto = await buscarProducto(productoIdValido);
    if (!producto) {
      throw new ErrorValidacion('El producto del pedido no existe.');
    }

    filas.push({
      productoId: producto.id,
      cantidad: cantidadValida,
      precioUnitario: calcularPrecio(producto),
    });
  }

  const total = filas.reduce((acc, f) => acc + f.precioUnitario * f.cantidad, 0);

  const { rows } = await db.query<Pedido>(
    `INSERT INTO pedidos (mesa, cliente, estado, total)
     VALUES ($1, $2, 'abierto', $3)
     RETURNING *`,
    [mesaValida, clienteValido, total]
  );
  const pedido = rows[0];

  for (const fila of filas) {
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [pedido.id, fila.productoId, fila.cantidad, fila.precioUnitario]
    );
  }

  return obtenerConItems(pedido.id);
}

async function buscarProducto(productoId: number): Promise<Producto> {
  const { rows } = await db.query<Producto>('SELECT * FROM productos WHERE id = $1', [productoId]);
  return rows[0];
}

export async function listar(mesa?: string, estado?: string, limit = 50): Promise<Pedido[]> {
  const condiciones: string[] = [];
  const valores: unknown[] = [];

  if (mesa !== undefined && mesa !== '') {
    const mesaValida = textoConFormato(mesa, 'mesa', 1, 10, /^[A-Za-z0-9 _-]+$/);
    valores.push(mesaValida);
    condiciones.push('mesa = $' + valores.length);
  }

  if (estado !== undefined && estado !== '') {
    const estadoValido = unoDe(estado, ALLOWED_ESTADOS_PEDIDO, 'estado');
    valores.push(estadoValido);
    condiciones.push('estado = $' + valores.length);
  }

  const where = condiciones.length > 0 ? ' WHERE ' + condiciones.join(' AND ') : '';
  const sql = 'SELECT * FROM pedidos' + where + ' ORDER BY id ASC';

  valores.push(limit); const { rows } = await db.query<Pedido>(sql + " LIMIT " + String.fromCharCode(36) + valores.length, valores);
  return rows;
}

export async function obtener(id: Id): Promise<Pedido | null> {
  const idValido = entero(id, 'id', 1, 2147483647);
  const { rows } = await db.query<Pedido>('SELECT * FROM pedidos WHERE id = $1', [idValido]);
  return rows[0] || null;
}

export async function obtenerConItems(id: Id): Promise<PedidoConItems | null> {
  const { rows: pedidos } = await db.query<Pedido>('SELECT * FROM pedidos WHERE id = $1', [id]);
  const pedido = pedidos[0];
  if (!pedido) return null;

  const { rows: items } = await db.query<PedidoItem>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pi.pedido_id = $1`,
    [id]
  );

  return { ...pedido, items };
}

/** Ítems de varios pedidos en una sola consulta. */
export async function itemsDePedidos(
  ids: readonly number[]
): Promise<(PedidoItem & { pedido_id: number })[]> {
  const idsValidos = ids.map((id) => entero(id, 'id de pedido', 1, 2147483647));
  if (idsValidos.length === 0) return [];
  const { rows } = await db.query<PedidoItem & { pedido_id: number }>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pi.pedido_id = ANY($1::int[])
      ORDER BY pi.pedido_id, pi.id`,
    [idsValidos]
  );
  return rows;
}

/** Pedidos de varias mesas en una sola consulta. */
export async function pedidosDeMesas(mesas: readonly string[]): Promise<Pedido[]> {
  const mesasValidas = mesas.map((mesa) => textoConFormato(mesa, 'mesa', 1, 10, /^[A-Za-z0-9 _-]+$/));
  if (mesasValidas.length === 0) return [];
  const { rows } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE mesa = ANY($1::text[]) ORDER BY id ASC',
    [mesasValidas]
  );
  return rows;
}

export async function cambiarEstado(id: Id, estado: string): Promise<Pedido | null> {
  const idValido = entero(id, 'id', 1, 2147483647);
  const estadoValido = unoDe(estado, ALLOWED_ESTADOS_PEDIDO, 'estado');

  const { rows } = await db.query<Pedido>(
    'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *',
    [estadoValido, idValido]
  );
  return rows[0] || null;
}
