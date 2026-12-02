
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
