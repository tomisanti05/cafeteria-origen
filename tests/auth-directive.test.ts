    import { describe, it } from 'node:test';
    import assert from 'node:assert/strict';
    import { graphql } from 'graphql';
    import { makeExecutableSchema } from '@graphql-tools/schema';
    import { aplicarDirectivaAuth } from '../src/graphql/directivas/auth';

    describe('Directiva @auth', () => {
    const typeDefs = `
        enum Rol {
        ADMIN
        CLIENTE
        }

        directive @auth(rol: Rol) on FIELD_DEFINITION

        type Query {
        publico: String!
        privado: String! @auth
        soloAdmin: String! @auth(rol: ADMIN)
        }
    `;

    const schemaBase = makeExecutableSchema({
        typeDefs,
        resolvers: {
        Query: {
            publico: () => 'público',
            privado: () => 'privado',
            soloAdmin: () => 'administración',
        },
        },
    });

    const schema = aplicarDirectivaAuth(schemaBase);

    it('permite acceder a un campo protegido con sesión', async () => {
        const resultado = await graphql({
        schema,
        source: '{ privado }',
        contextValue: {
            usuario: { id: 1, username: 'cliente', rol: 'cliente' },
        },
        });

        assert.equal(resultado.data?.privado, 'privado');
        assert.equal(resultado.errors, undefined);
    });

    it('rechaza el acceso sin sesión', async () => {
        const resultado = await graphql({
        schema,
        source: '{ privado }',
        contextValue: { usuario: null },
        });

        assert.equal(resultado.errors?.[0].extensions?.code, 'UNAUTHENTICATED');
    });

    it('permite el acceso a ADMIN', async () => {
        const resultado = await graphql({
        schema,
        source: '{ soloAdmin }',
        contextValue: {
            usuario: { id: 1, username: 'admin', rol: 'admin' },
        },
        });

        assert.equal(resultado.data?.soloAdmin, 'administración');
        assert.equal(resultado.errors, undefined);
    });

    it('rechaza CLIENTE cuando se exige ADMIN', async () => {
        const resultado = await graphql({
        schema,
        source: '{ soloAdmin }',
        contextValue: {
            usuario: { id: 2, username: 'cliente', rol: 'cliente' },
        },
        });

        assert.equal(resultado.errors?.[0].extensions?.code, 'FORBIDDEN');
    });
    });