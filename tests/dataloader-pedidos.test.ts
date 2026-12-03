import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';

import { apolloServer } from '../src/app';
import * as db from '../src/db';
import { prepararBase, productoPorNombre, limpiarDatosDePrueba } from './helpers';
import type { ContextoGraphQL } from '../src/graphql/contexto';
import type { UsuarioSesion } from '../src/tipos';

/** Contexto forjado (el login REST del helper no está migrado aún). */
function crearContextoPrueba(usuario: UsuarioSesion | null): ContextoGraphQL {
  return {
    req: {} as unknown as Request,
    res: {} as unknown as Response,
    usuario,
    sesion: usuario
      ? { usuario, creadaEn: Date.now(), expiraEn: Date.now() + 30 * 60 * 1000 }
      : null,
  };
}

const barista: UsuarioSesion = { id: 10, username: 'barista_test', rol: 'barista', nombre: 'Barista' };

interface PedidosRespuesta {
  pedidos: Array<{
    id: string;
    estado: string;
    total: number;
    mesa: { numero: number; pedidos: Array<{ estado: string }> } | null;
    items: Array<{ cantidad: number; subtotal: number; producto: { nombre: string } }>;
  }>;
}

/** Crea un pedido anónimo y devuelve su id. */
async function crearPedido(mesaId: number | null, productoIds: string[]): Promise<string> {
  const res = await apolloServer.executeOperation(
    {
      query: `
        mutation Crear($input: NuevoPedidoInput!) {
          crearPedido(input: $input) { id }
        }
      `,
      variables: {
        input: {
          mesaId,
          items: productoIds.map((productoId) => ({ productoId, cantidad: 1 })),
        },
      },
    },
    { contextValue: crearContextoPrueba(null) }
  );
  assert.equal(res.body.kind, 'single');
  const data = res.body.singleResult.data as { crearPedido: { id: string } } | null;
  assert.ok(data?.crearPedido?.id, `crearPedido falló: ${JSON.stringify(res.body.singleResult.errors)}`);
  return data.crearPedido.id;
}

async function consultarPedidos(): Promise<PedidosRespuesta> {
  const res = await apolloServer.executeOperation(
    {
      query: `
        query ColaConItems {
          pedidos {
            id
            estado
            total
            mesa {
              numero
              pedidos { estado }
            }
            items {
              cantidad
              subtotal
              producto { nombre }
            }
          }
        }
      `,
    },
    { contextValue: crearContextoPrueba(barista) }
  );
  assert.equal(res.body.kind, 'single');
  assert.equal(res.body.singleResult.errors, undefined);
  return res.body.singleResult.data as PedidosRespuesta;
}

describe('DataLoader: pedidos sin N+1', () => {
  let espresso: { id: number };
  let muffin: { id: number };

  before(async () => {
    await prepararBase();
    await limpiarDatosDePrueba();
    espresso = await productoPorNombre('Espresso Pocillo Colombia');
    muffin = await productoPorNombre('Muffin de chocolate');
  });

  after(async () => {
    await limpiarDatosDePrueba();
  });

  test('CA-1: listar 5 pedidos con 2 items no genera una consulta SQL por item', async () => {
    // 5 pedidos con 2 items cada uno, todos con mesa para pedir mesa { pedidos }.
    const ids = [];
    for (let i = 0; i < 5; i++) {
      ids.push(await crearPedido(4, [String(espresso.id), String(muffin.id)]));
    }

    // Contador de consultas SQL sobre el pool (db.query pasa por acá).
    const poolConQuery = db.pool as unknown as {
      query: (...args: unknown[]) => Promise<unknown>;
    };
    const original = poolConQuery.query.bind(db.pool);
    let consultas = 0;
    poolConQuery.query = (...args: unknown[]) => {
      consultas += 1;
      return original(...args);
    };

    let respuesta: PedidosRespuesta;
    try {
      respuesta = await consultarPedidos();
    } finally {
      poolConQuery.query = original;
    }

    // Correctitud: los 5 pedidos llegan con sus 2 items y su producto.
    assert.equal(respuesta.pedidos.length >= 5, true);
    const sembrados = respuesta.pedidos.filter((p) => ids.includes(p.id));
    assert.equal(sembrados.length, 5);
    for (const pedido of sembrados) {
      assert.equal(pedido.items.length, 2);
      assert.ok(pedido.items.every((i) => i.producto.nombre.length > 0));
      assert.equal(pedido.mesa?.numero, 4);
    }

    // Sin N+1: la cantidad de consultas no depende de la cantidad de pedidos.
    // Con N+1 eran ~21 (1 listado + 4 por pedido); con loaders son ~3.
    assert.ok(
      consultas <= 8,
      `Se esperaban ≤ 8 consultas SQL para 5 pedidos y se hicieron ${consultas}: sigue habiendo N+1.`
    );
  });

  test('CA-2: Mesa.pedidos devuelve los pedidos de la mesa con filtro de estado', async () => {
    const idPendiente = await crearPedido(5, [String(espresso.id)]);
    await crearPedido(5, [String(muffin.id)]);
    // El segundo pedido pasa a ENTREGADO (transición válida desde LISTO... no:
    // se actualiza directo en la base para no depender de la máquina de estados).
    await db.query(
      `UPDATE pedidos SET estado = 'entregado'
       WHERE id = (SELECT MAX(id) FROM pedidos WHERE mesa = '5')`
    );

    const res = await apolloServer.executeOperation(
      {
        query: `
          query Seguir($id: ID!) {
            pedido(id: $id) {
              mesa {
                numero
                pedidos { estado }
                pedidosFiltrados: pedidos(estado: ENTREGADO) { estado }
              }
            }
          }
        `,
        variables: { id: idPendiente },
      },
      { contextValue: crearContextoPrueba(null) }
    );
    assert.equal(res.body.kind, 'single');
    assert.equal(res.body.singleResult.errors, undefined);
    const mesa = (res.body.singleResult.data as {
      pedido: {
        mesa: {
          numero: number;
          pedidos: Array<{ estado: string }>;
          pedidosFiltrados: Array<{ estado: string }>;
        } | null;
      } | null;
    }).pedido?.mesa;

    assert.equal(mesa?.numero, 5);
    assert.equal(mesa?.pedidos.length, 2, 'La mesa 5 tiene 2 pedidos, sin filtro.');
    assert.equal(
      mesa?.pedidosFiltrados.length,
      1,
      'Con filtro ENTREGADO solo debe devolver el entregado.'
    );
    assert.equal(mesa?.pedidosFiltrados[0]?.estado, 'ENTREGADO');
  });

  test('CA-3: pedido sin mesa devuelve mesa null y filtro sin coincidencias devuelve []', async () => {
    const idSinMesa = await crearPedido(null, [String(espresso.id)]);

    const res = await apolloServer.executeOperation(
      {
        query: `
          query SinMesa($id: ID!) {
            pedido(id: $id) {
              mesa {
                pedidos(estado: CANCELADO) { id }
              }
            }
          }
        `,
        variables: { id: idSinMesa },
      },
      { contextValue: crearContextoPrueba(null) }
    );
    assert.equal(res.body.kind, 'single');
    assert.equal(res.body.singleResult.errors, undefined);
    const pedido = (res.body.singleResult.data as {
      pedido: { mesa: Array<{ id: string }> | null } | null;
    }).pedido;

    assert.equal(pedido?.mesa, null, 'Un pedido para retirar no tiene mesa.');
  });

  test('CA-3b: una mesa cuyo estado filtrado no coincide devuelve lista vacía', async () => {
    const idPendiente = await crearPedido(6, [String(espresso.id)]);

    const res = await apolloServer.executeOperation(
      {
        query: `
          query FiltroVacio($id: ID!) {
            pedido(id: $id) {
              mesa {
                pedidos(estado: CANCELADO) { id }
              }
            }
          }
        `,
        variables: { id: idPendiente },
      },
      { contextValue: crearContextoPrueba(null) }
    );
    assert.equal(res.body.kind, 'single');
    assert.equal(res.body.singleResult.errors, undefined);
    const mesa = (res.body.singleResult.data as {
      pedido: { mesa: { pedidos: Array<{ id: string }> } | null } | null;
    }).pedido?.mesa;

    assert.deepEqual(mesa?.pedidos, [], 'Sin pedidos en CANCELADO debe devolver [].');
  });
});
