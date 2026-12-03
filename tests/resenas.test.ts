
    import { describe, test, before } from 'node:test';
    import assert from 'node:assert/strict';
    import type { Request, Response } from 'express';

    import { apolloServer } from '../src/app';
    import * as db from '../src/db';
    import { prepararBase } from './helpers';
    import type { ContextoGraphQL } from '../src/graphql/contexto';
    import type { UsuarioSesion } from '../src/tipos';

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

    function extraerData<T>(
    respuesta: Awaited<ReturnType<typeof apolloServer.executeOperation>>
    ): T {
    assert.equal(respuesta.body.kind, 'single');
    assert.equal(respuesta.body.singleResult.errors, undefined);
    return respuesta.body.singleResult.data as T;
    }

    describe('Reseñas GraphQL', () => {
    before(async () => {
        await prepararBase();
        await db.query('DELETE FROM comentarios');
    });

    test('CA-1: cualquier usuario puede consultar las reseñas existentes', async () => {
        await db.query(
        `INSERT INTO comentarios (autor, texto, calificacion)
        VALUES ($1, $2, $3)`,
        ['Cliente de prueba', 'Excelente café', 5]
        );

        const respuesta = await apolloServer.executeOperation(
        {
            query: `
            query ConsultarResenas {
                resenas {
                id
                autor
                texto
                puntaje
                creadaEn
                }
            }
            `,
        },
        { contextValue: crearContextoPrueba(null) }
        );

        const data = extraerData<{
        resenas: Array<{
            id: string;
            autor: string;
            texto: string;
            puntaje: number;
            creadaEn: string;
        }>;
        }>(respuesta);

        assert.equal(data.resenas.length, 1);
        assert.equal(data.resenas[0].autor, 'Cliente de prueba');
        assert.equal(data.resenas[0].texto, 'Excelente café');
        assert.equal(data.resenas[0].puntaje, 5);
        assert.ok(data.resenas[0].creadaEn);
    });
    });


    test('CA-2: la consulta devuelve una lista vacía cuando no existen reseñas', async () => {
        await db.query('DELETE FROM comentarios');

        const respuesta = await apolloServer.executeOperation(
        {
            query: `
            query ConsultarResenas {
                resenas {
                id
                autor
                texto
                puntaje
                creadaEn
                }
            }
            `,
        },
        { contextValue: crearContextoPrueba(null) }
        );

        const data = extraerData<{ resenas: unknown[] }>(respuesta);

        assert.deepEqual(data.resenas, []);
    });


    test('CA-3: un usuario autenticado puede crear una reseña correctamente', async () => {
        const cliente: UsuarioSesion = {
        id: 20,
        username: 'cliente_test',
        rol: 'cliente',
        nombre: 'Cliente de prueba',
        };

        const respuesta = await apolloServer.executeOperation(
        {
            query: `
            mutation CrearResena($texto: String!, $puntaje: Int!) {
                crearResena(texto: $texto, puntaje: $puntaje) {
                id
                autor
                texto
                puntaje
                creadaEn
                }
            }
            `,
            variables: {
            texto: 'Muy buen café',
            puntaje: 5,
            },
        },
        { contextValue: crearContextoPrueba(cliente) }
        );

        assert.equal(respuesta.body.kind, 'single');
        assert.equal(respuesta.body.singleResult.errors, undefined);

        const data = respuesta.body.singleResult.data as {
        crearResena: {
            id: string;
            autor: string;
            texto: string;
            puntaje: number;
            creadaEn: string;
        };
        };

        assert.equal(data.crearResena.autor, 'cliente_test');
        assert.equal(data.crearResena.texto, 'Muy buen café');
        assert.equal(data.crearResena.puntaje, 5);
        assert.ok(data.crearResena.id);
        assert.ok(data.crearResena.creadaEn);
    });


    test('CA-4: un usuario no autenticado no puede crear una reseña', async () => {
        const respuesta = await apolloServer.executeOperation(
        {
            query: `
            mutation CrearResena($texto: String!, $puntaje: Int!) {
                crearResena(texto: $texto, puntaje: $puntaje) {
                id
                autor
                }
            }
            `,
            variables: {
            texto: 'Reseña anónima',
            puntaje: 4,
            },
        },
        { contextValue: crearContextoPrueba(null) }
        );

        assert.equal(respuesta.body.kind, 'single');
        assert.ok(respuesta.body.singleResult.errors);

        assert.equal(
        respuesta.body.singleResult.errors[0].extensions?.code,
        'UNAUTHENTICATED'
        );

        const { rows } = await db.query<{ cantidad: string }>(
        'SELECT COUNT(*) AS cantidad FROM comentarios WHERE texto = $1',
        ['Reseña anónima']
        );

        assert.equal(Number(rows[0].cantidad), 0);
    });


    test('CA-5: rechaza una reseña con texto vacío', async () => {
        const cliente: UsuarioSesion = {
        id: 20,
        username: 'cliente_test',
        rol: 'cliente',
        nombre: 'Cliente de prueba',
        };

        const respuesta = await apolloServer.executeOperation(
        {
            query: `
            mutation CrearResena($texto: String!, $puntaje: Int!) {
                crearResena(texto: $texto, puntaje: $puntaje) {
                id
                }
            }
            `,
            variables: {
            texto: '   ',
            puntaje: 5,
            },
        },
        { contextValue: crearContextoPrueba(cliente) }
        );

        assert.equal(respuesta.body.kind, 'single');
        assert.equal(
        respuesta.body.singleResult.errors?.[0].extensions?.code,
        'BAD_USER_INPUT'
        );
    });


    test('CA-6: rechaza una reseña con más de 500 caracteres', async () => {
        const cliente: UsuarioSesion = {
        id: 20,
        username: 'cliente_test',
        rol: 'cliente',
        nombre: 'Cliente de prueba',
        };

        const respuesta = await apolloServer.executeOperation(
        {
            query: `
            mutation CrearResena($texto: String!, $puntaje: Int!) {
                crearResena(texto: $texto, puntaje: $puntaje) {
                id
                }
            }
            `,
            variables: {
            texto: 'A'.repeat(501),
            puntaje: 5,
            },
        },
        { contextValue: crearContextoPrueba(cliente) }
        );

        assert.equal(respuesta.body.kind, 'single');
        assert.equal(
        respuesta.body.singleResult.errors?.[0].extensions?.code,
        'BAD_USER_INPUT'
        );
    });


    test('CA-7: rechaza puntajes menores a 1 y mayores a 5', async () => {
        const cliente: UsuarioSesion = {
        id: 20,
        username: 'cliente_test',
        rol: 'cliente',
        nombre: 'Cliente de prueba',
        };

        for (const puntaje of [0, 6]) {
        const respuesta = await apolloServer.executeOperation(
            {
            query: `
                mutation CrearResena($texto: String!, $puntaje: Int!) {
                crearResena(texto: $texto, puntaje: $puntaje) {
                    id
                }
                }
            `,
            variables: {
                texto: 'Buen café',
                puntaje,
            },
            },
            { contextValue: crearContextoPrueba(cliente) }
        );

        assert.equal(respuesta.body.kind, 'single');
        assert.equal(
            respuesta.body.singleResult.errors?.[0].extensions?.code,
            'BAD_USER_INPUT'
        );
        }
    });

        test('CA-8: rechaza un puntaje no entero', async () => {
    const cliente: UsuarioSesion = {
        id: 20,
        username: 'cliente_test',
        rol: 'cliente',
        nombre: 'Cliente de prueba',
    };

    const respuesta = await apolloServer.executeOperation(
        {
        query: `
            mutation CrearResena($texto: String!, $puntaje: Int!) {
            crearResena(texto: $texto, puntaje: $puntaje) {
                id
            }
            }
        `,
        variables: {
            texto: 'Buen café',
            puntaje: 3.5,
        },
        },
        { contextValue: crearContextoPrueba(cliente) }
    );

    assert.equal(respuesta.body.kind, 'single');
    assert.ok(respuesta.body.singleResult.errors);
    });