import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const RAIZ = process.cwd();

async function leer(relativo: string): Promise<string> {
  return readFile(path.join(RAIZ, relativo), 'utf8');
}

describe('Frontend GraphQL', () => {
  test('CA-4: el catálogo público usa Menu y el precio calculado por el servidor', async () => {
    const html = await leer('src/public/index.html');
    const app = await leer('src/public/js/app.js');

    assert.match(html, /\/js\/graphql\.js/);
    assert.match(html, /\/js\/app\.js/);
    assert.match(app, /query Menu/);
    assert.match(app, /precio/);
    assert.doesNotMatch(app, /precio_por_gramo/);
    assert.doesNotMatch(app, /calcularPrecio/);
  });

  test('CA-7: el panel admin usa Login, Logout y Yo de GraphQL', async () => {
    const html = await leer('src/public/admin.html');
    const app = await leer('src/public/js/admin.js');

    assert.match(html, /\/js\/graphql\.js[\s\S]*\/js\/admin\.js/);
    assert.match(app, /mutation Login/);
    assert.match(app, /mutation Logout/);
    assert.match(app, /query Yo/);
    assert.doesNotMatch(app, /postJSON\('\/auth\/login'/);
    assert.doesNotMatch(app, /postJSON\('\/auth\/logout'/);
    assert.doesNotMatch(app, /api\('\/auth\/yo'/);
  });
});
