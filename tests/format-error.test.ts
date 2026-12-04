    import { describe, it } from 'node:test';
    import assert from 'node:assert/strict';
    import { formatError } from '../src/graphql/format-error';

    describe('formatError', () => {
    it('convierte errores de costo máximo en BAD_USER_INPUT', () => {
        const resultado = formatError({
        message: 'Se superó el costo máximo permitido',
        extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
        });

        assert.equal(resultado.extensions?.code, 'BAD_USER_INPUT');
        assert.equal(resultado.message, 'Se superó el costo máximo permitido');
    });

    it('conserva el código de otros errores de validación GraphQL', () => {
        const resultado = formatError({
        message: 'Campo desconocido',
        extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
        });

        assert.equal(resultado.extensions?.code, 'GRAPHQL_VALIDATION_FAILED');
        assert.equal(resultado.message, 'Campo desconocido');
    });

    it('oculta los detalles de errores internos', () => {
        const resultado = formatError({
        message: 'Error interno secreto',
        extensions: { code: 'INTERNAL_SERVER_ERROR' },
        });

        assert.equal(
        resultado.message,
        'Ocurrió un error al procesar la solicitud.'
        );
        assert.equal(resultado.extensions?.code, 'INTERNAL_SERVER_ERROR');
    });

    it('usa INTERNAL_SERVER_ERROR si el error no tiene código', () => {
        const resultado = formatError({
        message: 'Error sin código',
        });

        assert.equal(
        resultado.message,
        'Ocurrió un error al procesar la solicitud.'
        );
        assert.equal(resultado.extensions?.code, 'INTERNAL_SERVER_ERROR');
    });
    });