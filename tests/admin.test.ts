
    import { describe, test, before } from 'node:test';
    import assert from 'node:assert/strict';
    import type { Request, Response } from 'express';

    import { apolloServer } from '../src/app';
    import * as db from '../src/db';
    import { prepararBase, crearUsuarioDePrueba } from './helpers';
    import type { ContextoGraphQL } from '../src/graphql/contexto';
    import type { UsuarioSesion } from '../src/tipos';

    function crearContextoPrueba(
    usuario: UsuarioSesion | null
    ): ContextoGraphQL {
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

    function extraerErrores(
    respuesta: Awaited<ReturnType<typeof apolloServer.executeOperation>>
    ) {
    assert.equal(respuesta.body.kind, 'single');
    return respuesta.body.singleResult.errors;
    }

    const admin: UsuarioSesion = {
    id: 9001,
    username: 'admin_test',
    rol: 'admin',
    nombre: 'Administrador',
    };

    const barista: UsuarioSesion = {
    id: 9002,
    username: 'barista_test',
    rol: 'barista',
    nombre: 'Barista',
    };

    describe('Administración GraphQL', () => {
    let usuarioObjetivoId: number;

    before(async () => {
        await prepararBase();

        await db.query(
        "DELETE FROM usuarios WHERE username = 'admin_graphql_objetivo'"
        );

        await crearUsuarioDePrueba(
        'admin_graphql_objetivo',
        'password_test',
        'cliente'
        );

        const { rows } = await db.query<{ id: number }>(
        'SELECT id FROM usuarios WHERE username = $1',
        ['admin_graphql_objetivo']
        );

        usuarioObjetivoId = rows[0].id;
    });

    test('un ADMIN puede consultar los usuarios', async () => {
        const respuesta = await apolloServer.executeOperation(
        {
            query: `
            query {
                usuarios {
                id
                usuario
                rol
                }
            }
            `,
        },
        { contextValue: crearContextoPrueba(admin) }
        );

        assert.equal(respuesta.body.kind, 'single');
        assert.equal(respuesta.body.singleResult.errors, undefined);

        const data = respuesta.body.singleResult.data as {
        usuarios: Array<{
            id: string;
            usuario: string;
            rol: string;
        }>;
        };

        assert.ok(
        data.usuarios.some(
            (usuario) => usuario.usuario === 'admin_graphql_objetivo'
        )
        );
    });

    test('un usuario sin sesión no puede consultar usuarios', async () => {
        const respuesta = await apolloServer.executeOperation(
        {
            query: 'query { usuarios { id usuario rol } }',
        },
        { contextValue: crearContextoPrueba(null) }
        );

        assert.equal(
        extraerErrores(respuesta)?.[0].extensions?.code,
        'UNAUTHENTICATED'
        );
    });

    test('un usuario que no es ADMIN no puede consultar usuarios', async () => {
        const respuesta = await apolloServer.executeOperation(
        {
            query: 'query { usuarios { id usuario rol } }',
        },
        { contextValue: crearContextoPrueba(barista) }
        );

        assert.equal(
        extraerErrores(respuesta)?.[0].extensions?.code,
        'FORBIDDEN'
        );
    });

    test('un ADMIN puede cambiar el rol de otro usuario', async () => {
        const respuesta = await apolloServer.executeOperation(
        {
            query: `
            mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
                cambiarRol(usuarioId: $usuarioId, rol: $rol) {
                id
                usuario
                rol
                }
            }
            `,
            variables: {
            usuarioId: String(usuarioObjetivoId),
            rol: 'BARISTA',
            },
        },
        { contextValue: crearContextoPrueba(admin) }
        );

        assert.equal(respuesta.body.kind, 'single');
        assert.equal(respuesta.body.singleResult.errors, undefined);

        const data = respuesta.body.singleResult.data as {
        cambiarRol: {
            usuario: string;
            rol: string;
        };
        };

        assert.equal(data.cambiarRol.usuario, 'admin_graphql_objetivo');
        assert.equal(data.cambiarRol.rol, 'BARISTA');
    });

    test('un ADMIN no puede cambiar su propio rol', async () => {
        const respuesta = await apolloServer.executeOperation(
        {
            query: `
            mutation {
                cambiarRol(usuarioId: "9001", rol: CLIENTE) {
                id
                usuario
                rol
                }
            }
            `,
        },
        { contextValue: crearContextoPrueba(admin) }
        );

        assert.equal(
        extraerErrores(respuesta)?.[0].extensions?.code,
        'FORBIDDEN'
        );
    });
    });
    
    test('un ADMIN no puede cambiar el rol de un usuario inexistente', async () => {
    const respuesta = await apolloServer.executeOperation(
        {
        query: `
            mutation {
            cambiarRol(usuarioId: "999999", rol: CLIENTE) {
                id
                usuario
                rol
            }
            }
        `,
        },
        { contextValue: crearContextoPrueba(admin) }
    );

    assert.equal(
        extraerErrores(respuesta)?.[0].extensions?.code,
        'NOT_FOUND'
    );
    });


    test('un ADMIN puede consultar el reporte por origen', async () => {
        const respuesta = await apolloServer.executeOperation(
        {
            query: `
            query {
                reportePorOrigen {
                origen
                unidades
                facturado
                }
            }
            `,
        },
        { contextValue: crearContextoPrueba(admin) }
        );

        assert.equal(respuesta.body.kind, 'single');
        assert.equal(respuesta.body.singleResult.errors, undefined);
    });

    test('un usuario sin permisos no puede consultar el reporte', async () => {
        const respuesta = await apolloServer.executeOperation(
        {
            query: `
            query {
                reportePorOrigen {
                origen
                unidades
                facturado
                }
            }
            `,
        },
        { contextValue: crearContextoPrueba(barista) }
        );

        assert.equal(
        extraerErrores(respuesta)?.[0].extensions?.code,
        'FORBIDDEN'
        );
    });

    test('un ADMIN puede probar un host permitido', async () => {
    const respuesta = await apolloServer.executeOperation(
        {
        query: 'mutation { probarConexion(host: "localhost") }',
        },
        { contextValue: crearContextoPrueba(admin) }
    );

    assert.equal(respuesta.body.kind, 'single');
    assert.equal(respuesta.body.singleResult.errors, undefined);

    const data = respuesta.body.singleResult.data as {
        probarConexion: boolean;
    };

    assert.equal(data.probarConexion, true);
    });

    test('probarConexion rechaza hosts fuera de la lista blanca', async () => {
    const respuesta = await apolloServer.executeOperation(
        {
        query: 'mutation { probarConexion(host: "127.0.0.1; echo INYECCION") }',
        },
        { contextValue: crearContextoPrueba(admin) }
    );

    assert.equal(respuesta.body.kind, 'single');
    assert.equal(respuesta.body.singleResult.errors, undefined);

    const data = respuesta.body.singleResult.data as {
        probarConexion: boolean;
    };

    assert.equal(data.probarConexion, false);
    });