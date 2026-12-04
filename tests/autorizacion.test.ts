    import { describe, it } from 'node:test';
    import assert from 'node:assert/strict';
    import { GraphQLError } from 'graphql';
    import { exigirAdmin } from '../src/graphql/autorizacion';
    import type { ContextoGraphQL } from '../src/graphql/contexto';

    describe('exigirAdmin', () => {
    it('rechaza a usuarios no autenticados', () => {
        assert.throws(
        () => exigirAdmin({ usuario: null } as ContextoGraphQL),
        (error: unknown) =>
            error instanceof GraphQLError &&
            error.extensions.code === 'UNAUTHENTICATED'
        );
    });

    it('rechaza a usuarios que no son administradores', () => {
        const contexto = {
        usuario: { rol: 'cliente' },
        } as ContextoGraphQL;

        assert.throws(
        () => exigirAdmin(contexto),
        (error: unknown) =>
            error instanceof GraphQLError &&
            error.extensions.code === 'FORBIDDEN'
        );
    });

    it('permite el acceso a administradores', () => {
        const contexto = {
        usuario: { rol: 'admin' },
        } as ContextoGraphQL;

        assert.doesNotThrow(() => exigirAdmin(contexto));
    });
    });