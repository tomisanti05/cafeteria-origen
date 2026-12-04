    import { describe, it } from 'node:test';
    import assert from 'node:assert/strict';
    import { esquemaResena } from '../src/graphql/esquemas-resena';

    describe('esquemaResena', () => {
    it('acepta una reseña válida', () => {
        const resultado = esquemaResena.safeParse({
        texto: 'Muy buen café',
        puntaje: 5,
        });

        assert.equal(resultado.success, true);
    });

    it('rechaza un texto vacío o con espacios', () => {
        const resultado = esquemaResena.safeParse({
        texto: '   ',
        puntaje: 5,
        });

        assert.equal(resultado.success, false);
    });

    it('rechaza textos de más de 500 caracteres', () => {
        const resultado = esquemaResena.safeParse({
        texto: 'a'.repeat(501),
        puntaje: 5,
        });

        assert.equal(resultado.success, false);
    });

    it('rechaza puntajes menores a 1 o mayores a 5', () => {
        for (const puntaje of [0, 6]) {
        const resultado = esquemaResena.safeParse({
            texto: 'Buen café',
            puntaje,
        });

        assert.equal(resultado.success, false);
        }
    });

    it('rechaza puntajes que no sean enteros', () => {
        const resultado = esquemaResena.safeParse({
        texto: 'Buen café',
        puntaje: 3.5,
        });

        assert.equal(resultado.success, false);
    });
    });