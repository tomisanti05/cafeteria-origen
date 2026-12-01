import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import { ApolloServer } from '@apollo/server';
import fs from 'fs';
import path from 'path';

import { apolloServer } from '../src/app';
import * as db from '../src/db';
import { prepararBase } from './helpers';
import type { ContextoGraphQL } from '../src/graphql/contexto';
import type { UsuarioSesion } from '../src/tipos';
import { resolvers } from '../src/graphql/resolvers';

function crearContextoPrueba(usuario: UsuarioSesion | null): ContextoGraphQL {
  return {
    req: {} as unknown as Request,
    res: {} as unknown as Response,
    usuario,
    sesion: usuario
      ? {
          usuario,
          creadaEn: Date.now(),
          expiraEn: Date.now() + 30 * 60 * 1000,
        }
      : null,
  };
}

const barista: UsuarioSesion = { id: 10, username: 'barista_test', rol: 'barista', nombre: 'Barista' };
const mozo: UsuarioSesion = { id: 11, username: 'mozo_test', rol: 'mozo', nombre: 'Mozo' };
const admin: UsuarioSesion = { id: 1, username: 'admin_test', rol: 'admin', nombre: 'Admin' };
const cliente: UsuarioSesion = { id: 20, username: 'cliente_test', rol: 'cliente', nombre: 'Cliente' };

function extraerError(respuesta: Awaited<ReturnType<typeof apolloServer.executeOperation>>) {
  assert.equal(respuesta.body.kind, 'single');
  const errores = respuesta.body.singleResult.errors;
  assert.ok(errores && errores.length > 0, 'Se esperaba un error GraphQL');
  return errores[0];
}

function extraerData<T>(respuesta: Awaited<ReturnType<typeof apolloServer.executeOperation>>): T {
  assert.equal(respuesta.body.kind, 'single');
  assert.equal(respuesta.body.singleResult.errors, undefined);
  return respuesta.body.singleResult.data as T;
}

describe('Resolvers Cola de Barra (Query.pedidos, cambiarEstadoPedido, resetear/sembrar)', () => {
  let pedidoIdPrueba = 0;

  before(async () => {
    await prepararBase();
    await db.query('DELETE FROM pedido_items');
    await db.query('DELETE FROM pedidos');

    const { rows: prodRows } = await db.query<{ id: number }>(
      'SELECT id FROM productos ORDER BY id ASC LIMIT 1'
    );
    const productoId = prodRows[0].id;

    const { rows: pedRows } = await db.query<{ id: number }>(
      `INSERT INTO pedidos (mesa, cliente, estado, total)
       VALUES ('4', 'Lucía', 'abierto', 5740)
       RETURNING id`
    );
    pedidoIdPrueba = pedRows[0].id;

    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, 1, 5740)`,
      [pedidoIdPrueba, productoId]
    );
  });

  test('CA-1: personal autorizado (BARISTA, MOZO, ADMIN) consulta pedidos filtrados con mesa e items', async () => {
    const query = `
      query ColaBarra($estado: EstadoPedido, $mesaId: Int) {
        pedidos(estado: $estado, mesaId: $mesaId) {
          id
          estado
          total
          mesa {
            id
            numero
          }
          items {
            cantidad
            subtotal
            producto {
              id
              nombre
            }
          }
        }
      }
    `;

    for (const rolUsuario of [barista, mozo, admin]) {
      const res = await apolloServer.executeOperation(
        { query, variables: { estado: 'PENDIENTE', mesaId: 4 } },
        { contextValue: crearContextoPrueba(rolUsuario) }
      );
      const data = extraerData<{
        pedidos: Array<{
          id: string;
          estado: string;
          mesa: { numero: number } | null;
          items: Array<{ cantidad: number; subtotal: number; producto: { nombre: string } }>;
        }>;
      }>(res);

      assert.equal(data.pedidos.length, 1);
      assert.equal(data.pedidos[0].id, String(pedidoIdPrueba));
      assert.equal(data.pedidos[0].estado, 'PENDIENTE');
      assert.equal(data.pedidos[0].mesa?.numero, 4);
      assert.equal(data.pedidos[0].items.length, 1);
      assert.equal(data.pedidos[0].items[0].cantidad, 1);
    }
  });

  test('CA-2: usuario anónimo recibe UNAUTHENTICATED y CLIENTE recibe FORBIDDEN en Query.pedidos', async () => {
    const query = `query { pedidos { id } }`;

    const resAnon = await apolloServer.executeOperation(
      { query },
      { contextValue: crearContextoPrueba(null) }
    );
    const errAnon = extraerError(resAnon);
    assert.equal(errAnon.extensions?.code, 'UNAUTHENTICATED');

    const resCliente = await apolloServer.executeOperation(
      { query },
      { contextValue: crearContextoPrueba(cliente) }
    );
    const errCliente = extraerError(resCliente);
    assert.equal(errCliente.extensions?.code, 'FORBIDDEN');
  });

  test('CA-3: barista avanza estado PENDIENTE -> EN_PREPARACION -> LISTO -> ENTREGADO', async () => {
    const mutation = `
      mutation Avanzar($id: ID!, $estado: EstadoPedido!) {
        cambiarEstadoPedido(id: $id, estado: $estado) {
          id
          estado
        }
      }
    `;

    for (const siguiente of ['EN_PREPARACION', 'LISTO', 'ENTREGADO']) {
      const res = await apolloServer.executeOperation(
        { query: mutation, variables: { id: String(pedidoIdPrueba), estado: siguiente } },
        { contextValue: crearContextoPrueba(barista) }
      );
      const data = extraerData<{ cambiarEstadoPedido: { id: string; estado: string } }>(res);
      assert.equal(data.cambiarEstadoPedido.estado, siguiente);
    }
  });

  test('CA-4: permite cancelar un pedido que está en PENDIENTE', async () => {
    const { rows } = await db.query<{ id: number }>(
      `INSERT INTO pedidos (mesa, cliente, estado, total)
       VALUES ('2', 'Mateo', 'abierto', 2500)
       RETURNING id`
    );
    const idCancelable = rows[0].id;

    const mutation = `
      mutation Cancelar($id: ID!) {
        cambiarEstadoPedido(id: $id, estado: CANCELADO) {
          id
          estado
        }
      }
    `;
    const res = await apolloServer.executeOperation(
      { query: mutation, variables: { id: String(idCancelable) } },
      { contextValue: crearContextoPrueba(mozo) }
    );
    const data = extraerData<{ cambiarEstadoPedido: { estado: string } }>(res);
    assert.equal(data.cambiarEstadoPedido.estado, 'CANCELADO');
  });

  test('CA-5: rechaza transición inválida con BAD_USER_INPUT', async () => {
    const { rows } = await db.query<{ id: number }>(
      `INSERT INTO pedidos (mesa, cliente, estado, total)
       VALUES ('5', 'Sofía', 'preparando', 3000)
       RETURNING id`
    );
    const idEnPrep = rows[0].id;

    const mutation = `
      mutation TransicionInvalida($id: ID!) {
        cambiarEstadoPedido(id: $id, estado: CANCELADO) {
          id
          estado
        }
      }
    `;
    const res = await apolloServer.executeOperation(
      { query: mutation, variables: { id: String(idEnPrep) } },
      { contextValue: crearContextoPrueba(barista) }
    );
    const err = extraerError(res);
    assert.equal(err.extensions?.code, 'BAD_USER_INPUT');
  });

  test('CA-6: rechaza anónimo (UNAUTHENTICATED), CLIENTE (FORBIDDEN) e id inexistente (NOT_FOUND)', async () => {
    const mutation = `
      mutation Cambiar($id: ID!, $estado: EstadoPedido!) {
        cambiarEstadoPedido(id: $id, estado: $estado) {
          id
        }
      }
    `;

    const resAnon = await apolloServer.executeOperation(
      { query: mutation, variables: { id: '1', estado: 'EN_PREPARACION' } },
      { contextValue: crearContextoPrueba(null) }
    );
    assert.equal(extraerError(resAnon).extensions?.code, 'UNAUTHENTICATED');

    const resCliente = await apolloServer.executeOperation(
      { query: mutation, variables: { id: '1', estado: 'EN_PREPARACION' } },
      { contextValue: crearContextoPrueba(cliente) }
    );
    assert.equal(extraerError(resCliente).extensions?.code, 'FORBIDDEN');

    const resInexistente = await apolloServer.executeOperation(
      { query: mutation, variables: { id: '999999', estado: 'EN_PREPARACION' } },
      { contextValue: crearContextoPrueba(admin) }
    );
    assert.equal(extraerError(resInexistente).extensions?.code, 'NOT_FOUND');
  });

  test('CA-7: resetear y sembrar solo existen cuando NODE_ENV=test', async () => {
    // Fuera de NODE_ENV=test, un servidor con el esquema base debe rechazar resetear/sembrar
    const sdlBase = fs.readFileSync(
      path.join(__dirname, '..', 'src', 'graphql', 'schema.graphql'),
      'utf8'
    );
    const serverProduccion = new ApolloServer<ContextoGraphQL>({
      typeDefs: sdlBase,
      resolvers,
    });
    await serverProduccion.start();
    const resProd = await serverProduccion.executeOperation(
      { query: 'mutation { resetear }' },
      { contextValue: crearContextoPrueba(admin) }
    );
    await serverProduccion.stop();
    assert.equal(extraerError(resProd).extensions?.code, 'GRAPHQL_VALIDATION_FAILED');

    // En NODE_ENV=test (esta corrida), resetear y sembrar deben devolver true
    const resReset = await apolloServer.executeOperation(
      { query: 'mutation { resetear }' },
      { contextValue: crearContextoPrueba(null) }
    );
    const dataReset = extraerData<{ resetear: boolean }>(resReset);
    assert.equal(dataReset.resetear, true);

    const resSembrar = await apolloServer.executeOperation(
      { query: 'mutation { sembrar }' },
      { contextValue: crearContextoPrueba(null) }
    );
    const dataSembrar = extraerData<{ sembrar: boolean }>(resSembrar);
    assert.equal(dataSembrar.sembrar, true);
  });
});
