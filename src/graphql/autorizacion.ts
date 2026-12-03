    import { GraphQLError } from 'graphql';
    import type { ContextoGraphQL } from './contexto';

    export function exigirAdmin(contexto: ContextoGraphQL): void {
    if (!contexto.usuario) {
        throw new GraphQLError('Necesitás iniciar sesión.', {
        extensions: { code: 'UNAUTHENTICATED' },
        });
    }

    if (contexto.usuario.rol !== 'admin') {
        throw new GraphQLError('No tenés permisos de administrador.', {
        extensions: { code: 'FORBIDDEN' },
        });
    }
    }