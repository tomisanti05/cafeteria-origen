import type { GraphQLFormattedError } from 'graphql';

    export function formatError(
    formattedError: GraphQLFormattedError
    ): GraphQLFormattedError {
    const codigo = formattedError.extensions?.code;

    if (
        codigo === 'GRAPHQL_VALIDATION_FAILED' &&
        formattedError.message.includes('costo máximo')
    ) {
        return {
        message: formattedError.message,
        extensions: { code: 'BAD_USER_INPUT' },
        };
    }

    if (codigo === 'GRAPHQL_VALIDATION_FAILED') {
        return {
        message: formattedError.message,
        extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
        };
    }

    const extensiones: { code: string; retryAfter?: number } = {
        code: typeof codigo === 'string' ? codigo : 'INTERNAL_SERVER_ERROR',
    };

    if (typeof formattedError.extensions?.retryAfter === 'number') {
        extensiones.retryAfter = formattedError.extensions.retryAfter;
    }

    return {
        message: 'Ocurrió un error al procesar la solicitud.',
        extensions: extensiones,
    };
}