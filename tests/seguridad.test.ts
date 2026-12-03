/**
 * =============================================================================
 * BATERÍA DE TESTS DE SEGURIDAD — Cafetería Origen
 * =============================================================================
 *
 * A diferencia de `tests/*.test.ts` (que son FUNCIONALES y siempre están en
 * verde), esta batería comprueba que **las fallas de seguridad estén
 * efectivamente corregidas**: hace la petición maliciosa y verifica que ya
 * NO tiene efecto.
 *
 * Estado inicial (versión vulnerable): ✘ falla
 * Estado final (versión corregida):   ✔ pasa
 *
 *   docker compose exec app npm run test:seguridad
 *
 * IMPORTANTE — Alcance ethicalo:
 * Todos los payloads de esta archivo se ejecutan contra la instalación LOCAL
 * del proyecto (localhost / la base de datos del propio contenedor). No
 * apuntan a ningún sistema externo ni se automatiza ningún ataque contra
 * terceros. El objetivo es verificar la DEFENSA, no la explotación.
 *
 * La batería de fuerza bruta va en un archivo aparte
 * (`seguridad-fuerza-bruta.test.ts`) porque el rate limiting es un contador
 * en memoria: si compartiera proceso con los demás tests, bloquearía los
 * logins de esta misma suite.
 * =============================================================================
 */

import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'node:child_process';

import * as db from '../src/db';
import { apolloServer } from '../src/app';
import { crearLoaders } from '../src/graphql/loaders';
import type { ContextoGraphQL } from '../src/graphql/contexto';
import type { UsuarioSesion } from '../src/tipos';
import type { Request, Response } from 'express';
import {
  app,
  agente,
  prepararBase,
  login,
  productoPorNombre,
  crearUsuarioDePrueba,
  cookieCruda,
  MARCA_PRUEBA,
  limpiarDatosDePrueba,
} from './helpers';
import type { ProductoConPrecio } from '../src/tipos';

/** Cuerpo JSON de una petición. */
type Cuerpo = Record<string, unknown>;

/** Cualquier cliente HTTP que sepa hacer un GET (agente o `conSesion`). */
interface ClienteGet {
  get(url: string): PromiseLike<request.Response>;
}

interface InfoCsrf {
  token: string;
  cookies: string;
}

/**
 * Limpia los datos que dejaron corridas anteriores de la batería.
 *
 * Importa: sobre la versión vulnerable, la batería crea pedidos con total
 * negativo y con total `NaN` (el `NaN` envenena cualquier `SUM` de la base y
 * hace fallar los tests funcionales de facturación). La batería tiene que
 * dejar la base como la encontró.
 */
before(async () => {
  await limpiarDatosDePrueba();
});

/* ------------------------------- utilidades ------------------------------ */

/**
 * Construye una cabecera Cookie con todas las cookies de una respuesta.
 * Sirve para el patrón double-submit del token anti-CSRF: la cookie `csrf`
 * tiene que viajar junto con el token.
 */
function cookiesDe(res: request.Response): string {
  const setCookie = (res.headers['set-cookie'] as unknown as string[] | undefined) || [];
  return setCookie.map((c) => c.split(';')[0]).join('; ');
}

/** Une dos cabeceras Cookie sin repetir cookies. */
function unirCookies(a?: string, b?: string): string {
  const partes = `${a || ''}; ${b || ''}`.split(';').map((s) => s.trim()).filter(Boolean);
  const vistas = new Set<string>();
  const unicas: string[] = [];
  for (const p of partes) {
    const nombre = p.split('=')[0];
    if (vistas.has(nombre)) continue;
    vistas.add(nombre);
    unicas.push(p);
  }
  return unicas.join('; ');
}

/**
 * Busca el token anti-CSRF en las rutas habituales o en un input hidden.
 * Devuelve { token, cookies } o null.
 */
async function obtenerTokenCsrf(http: ClienteGet): Promise<InfoCsrf | null> {
  const rutas = ['/api/csrf-token', '/api/auth/csrf-token', '/api/auth/csrf', '/api/csrf'];
  for (const ruta of rutas) {
    try {
      const res = await http.get(ruta);
      if (res.status === 200 && res.body) {
        const token = res.body.token || res.body.csrfToken;
        if (token) return { token, cookies: cookiesDe(res) };
      }
    } catch (err) { /* esa ruta no existe */ }
  }
  for (const pagina of ['/', '/admin.html']) {
    try {
      const res = await http.get(pagina);
      const m = /name="_csrf"\s+value="([^"]+)"/.exec(res.text || '');
      if (m) return { token: m[1], cookies: '' };
    } catch (err) { /* sin formularios renderizados en el server */ }
  }
  return null;
}

/** Extrae el valor de la cookie `sid` de una cabecera Set-Cookie cruda. */
function valorSid(cookie: string): string | null {
  const m = /sid=([^;]+)/.exec(cookie || '');
  return m ? m[1] : null;
}

/**
 * Inicia sesión y devuelve las cookies de la respuesta.
 *
 * Se mandan las cookies a mano en vez de usar un agente porque las cookies
 * con la bandera `Secure` no se guardan sobre HTTP: con el agente, la sesión
 * se perdería y los tests medirían la cosa equivocada.
 */
async function autenticar(username: string, password: string) {
  const res = await request(app).post('/api/auth/login').send({ username, password });
  return { res, cookies: cookiesDe(res), sid: valorSid(cookieCruda(res)) };
}

/** Cliente HTTP que manda las cookies de sesión en cada petición. */
function conSesion(cookies: string) {
  const cabeceras = { Cookie: cookies || '' };
  return {
    get: (url: string) => request(app).get(url).set(cabeceras),
    post: (url: string, cuerpo?: Cuerpo) => request(app).post(url).set(cabeceras).send(cuerpo || {}),
    put: (url: string, cuerpo?: Cuerpo) => request(app).put(url).set(cabeceras).send(cuerpo || {}),
    patch: (url: string, cuerpo?: Cuerpo) => request(app).patch(url).set(cabeceras).send(cuerpo || {}),
    delete: (url: string) => request(app).delete(url).set(cabeceras),
  };
}

/** Texto completo de una respuesta JSON (para buscar filtraciones). */
function cuerpo(res: request.Response): string {
  return JSON.stringify(res.body || {});
}

/* ============================ 1. SQL INJECTION ============================ */

describe('Seguridad · Inyección SQL', () => {
  before(async () => {
    await prepararBase();
  });

  test('la búsqueda del catálogo NO se puede ampliar con SQL', async () => {
    const payload = "' or '1'='1";
    const res = await agente().get(`/api/productos?q=${encodeURIComponent(payload)}`);
    const productos: ProductoConPrecio[] = res.body.productos || [];

    const escaparon = productos.filter(
      (p) => !`${p.nombre} ${p.descripcion}`.toLowerCase().includes(payload)
    );
    assert.equal(
      escaparon.length,
      0,
      `La búsqueda devolvió ${productos.length} productos (${escaparon.length} que no contienen el texto buscado): el payload sigue inyectando SQL en el catálogo.`
    );
  });

  test('el filtro por origen NO se puede ampliar con SQL', async () => {
    const res = await agente().get(
      `/api/productos?variedad=${encodeURIComponent("Colombia' OR '1'='1")}`
    );
    const productos: ProductoConPrecio[] = res.body.productos || [];

    const fueraDeColombia = productos.filter((p) => p.variedad !== 'Colombia');
    assert.equal(
      fueraDeColombia.length,
      0,
      `El filtro por origen devolvió ${productos.length} productos (${fueraDeColombia.length} de otros orígenes): el payload sigue inyectando SQL.`
    );
  });

  test('el filtro por mesa NO se puede ampliar con SQL', async () => {
    // Migrado de REST (GET /api/pedidos?mesa=) a Query.pedidos(mesaId).
    // Se siembran pedidos en dos mesas y se verifica que el filtro acota:
    // el valor viaja por variables al SQL parametrizado del servicio.
    // El contexto se forja (como en cola-barra.test.ts) porque el login REST
    // del helper aún no está migrado a GraphQL (le corresponde a Auth/Usuarios).
    await db.query(
      `INSERT INTO pedidos (mesa, cliente, estado, total)
       VALUES ('4', $1, 'abierto', 100), ('5', $1, 'abierto', 100)`,
      [MARCA_PRUEBA]
    );

    try {
      const usuario: UsuarioSesion = {
        id: 1,
        username: 'barista_sqli',
        rol: 'barista',
        nombre: 'Barista',
      };
      const contexto: ContextoGraphQL = {
        req: {} as unknown as Request,
        res: {} as unknown as Response,
        usuario,
        sesion: {
          usuario,
          creadaEn: Date.now(),
          expiraEn: Date.now() + 30 * 60 * 1000,
        },
      };

      const QUERY_FILTRO = `
        query FiltroPorMesa($mesaId: Int) {
          pedidos(mesaId: $mesaId) {
            mesa { numero }
          }
        }
      `;

      const respuesta = await apolloServer.executeOperation(
        { query: QUERY_FILTRO, variables: { mesaId: 4 } },
        { contextValue: contexto }
      );
      assert.equal(respuesta.body.kind, 'single');
      assert.equal(respuesta.body.singleResult.errors, undefined);
      const pedidos = (respuesta.body.singleResult.data as {
        pedidos: Array<{ mesa: { numero: number } | null }>;
      }).pedidos;

      assert.ok(pedidos.length > 0, 'Debería encontrar pedidos de la mesa 4.');
      assert.ok(
        pedidos.every((p) => p.mesa?.numero === 4),
        `El filtro por mesa devolvió pedidos de otras mesas: el payload sigue inyectando SQL.`
      );

      // El payload clásico de inyección ya no siquiera pasa la validación
      // de tipos: mesaId es Int y llega por variables, no interpolado.
      const respuestaInyeccion = await apolloServer.executeOperation(
        { query: QUERY_FILTRO, variables: { mesaId: "' OR '1'='1" } },
        { contextValue: contexto }
      );
      assert.equal(respuestaInyeccion.body.kind, 'single');
      const errores = respuestaInyeccion.body.singleResult.errors || [];
      assert.ok(errores.length > 0, 'El payload de inyección debió ser rechazado.');
      assert.equal(errores[0].extensions?.code, 'BAD_USER_INPUT');
    } finally {
      await db.query('DELETE FROM pedidos WHERE cliente = $1', [MARCA_PRUEBA]);
    }
  });

  test('el reporte por origen NO filtra otras tablas con UNION', async () => {
    const res = await agente().get(
      `/api/reportes/ventas-por-variedad?variedad=${encodeURIComponent(
        "Brasil' UNION SELECT username, password, 1, 1 FROM usuarios--"
      )}`
    );

    const { rows: usuarios } = await db.query('SELECT username, password FROM usuarios');
    const texto = cuerpo(res);
    const filtradas = usuarios.filter(
      (u) => u.password && u.password.length >= 6 && texto.includes(u.password)
    );

    assert.equal(
      filtradas.length,
      0,
      `El reporte devolvió datos de la tabla usuarios mediante UNION (${filtradas
        .map((u) => u.username)
        .join(', ')}): la inyección SQL del reporte sigue abierta.`
    );
  });

  test('la aplicación NO se conecta con un superusuario de la base', async () => {
    const { rows } = await db.query(
      `SELECT current_user AS usuario,
              (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS es_superusuario`
    );
    assert.equal(
      rows[0].es_superusuario,
      false,
      `La aplicación se conecta como "${rows[0].usuario}", que es superusuario: usá el usuario origen_app con permisos reducidos (mínimos privilegios).`
    );
  });
});

/* ================================ 2. XSS ================================ */

describe('Seguridad · Cross-Site Scripting', () => {
  before(async () => {
    await prepararBase();
  });

  test('el servidor NO devuelve HTML sin escapar en los errores', async () => {
    const payload = '<script>alert(1)</script>';
    const res = await agente().get(`/api/productos/${encodeURIComponent(payload)}`);
    const texto = cuerpo(res);

    assert.ok(
      !/<script/i.test(texto),
      `La respuesta del servidor devuelve el HTML recibido tal cual: ${texto}`
    );
  });

  test('el login NO devuelve HTML sin escapar en el mensaje de error', async () => {
    const res = await login(agente(), '<img src=x onerror=alert(1)>', 'x');
    const texto = cuerpo(res);

    assert.ok(
      !/<img/i.test(texto),
      `El mensaje de error del login devuelve HTML sin escapar: ${texto}`
    );
  });

  test('el cliente NO inserta datos con innerHTML', () => {
    const dir = path.join(__dirname, '..', 'src', 'public', 'js');
    const archivos = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));

    const conInnerHtml = [];
    for (const archivo of archivos) {
      const contenido = fs.readFileSync(path.join(dir, archivo), 'utf8');
      // Si el grupo usa una librería sanitizadora (DOMPurify), se acepta.
      if (/DOMPurify/i.test(contenido)) continue;
      if (/\.innerHTML\s*=/.test(contenido)) {
        conInnerHtml.push(`src/public/js/${archivo}`);
      }
    }

    assert.deepEqual(
      conInnerHtml,
      [],
      `Estos archivos siguen inyectando con innerHTML: ${conInnerHtml.join(', ')}. Usá textContent o document.createElement.`
    );
  });
});

/* =============================== 3. CSRF =============================== */

describe('Seguridad · CSRF', () => {
  before(async () => {
    await prepararBase();
  });

  after(async () => {
    await limpiarDatosDePrueba();
  });

  test('existe un token anti-CSRF y las peticiones sin token se rechazan', async () => {
    await crearUsuarioDePrueba('sec_csrf', 'Sec_Clave_2024!', 'admin');
    const { res: loginRes, cookies } = await autenticar('sec_csrf', 'Sec_Clave_2024!');
    assert.equal(loginRes.status, 200, 'No se pudo iniciar sesión con el usuario de prueba.');

    const info = await obtenerTokenCsrf(conSesion(cookies));
    assert.ok(
      info && info.token,
      'No se encontró ningún token anti-CSRF. La app debe generar un token aleatorio por sesión, ' +
        'exponerlo (por ejemplo GET /api/csrf-token) y validarlo en el servidor.'
    );

    const producto = await productoPorNombre('Espresso Pocillo Brasil');
    const cuerpoPedido = {
      mesa: '1',
      cliente: MARCA_PRUEBA,
      items: [{ productoId: producto.id, cantidad: 1 }],
    };

    // Sin token: tiene que ser rechazado.
    const sinToken = await conSesion(cookies).post('/api/pedidos', cuerpoPedido);
    assert.ok(
      sinToken.status >= 400,
      `La API aceptó un POST sin token anti-CSRF (status ${sinToken.status}).`
    );

    // Con token: tiene que funcionar.
    const conToken = await conSesion(unirCookies(cookies, info.cookies))
      .post('/api/pedidos', Object.assign({}, cuerpoPedido, { _csrf: info.token }))
      .set('X-CSRF-Token', info.token);
    assert.ok(
      conToken.status < 500,
      `La API devolvió ${conToken.status} al enviar el token: revisá la verificación.`
    );
  });
});

/* ========================== 4. VALIDACIÓN ========================== */

describe('Seguridad · Validación de entrada', () => {
  before(async () => {
    await prepararBase();
  });

  after(async () => {
    // Los pedidos y la reseña que crean estos tests se borran: sobre la
    // versión vulnerable quedan con total negativo o `NaN` y romperían la
    // facturación de los tests funcionales.
    await limpiarDatosDePrueba();
  });

  test('no se aceptan cantidades negativas', async () => {
    const producto = await productoPorNombre('Espresso Pocillo Colombia');
    const { rows: antes } = await db.query<{ total: string }>(
      'SELECT COUNT(*)::text AS total FROM pedidos'
    );
    const res = await agente().post('/graphql').send({
      query: `
        mutation SeguridadCantidadNegativa($input: NuevoPedidoInput!) {
          crearPedido(input: $input) { id total }
        }
      `,
      variables: {
        input: {
          mesaId: 1,
          items: [{ productoId: String(producto.id), cantidad: -5 }],
        },
      },
    });

    const errores = res.body.errors || [];
    assert.ok(errores.length > 0, 'La API aceptó una cantidad negativa.');
    assert.equal(errores[0].extensions?.code, 'BAD_USER_INPUT');
    assert.ok(
      !/stack|SELECT|INSERT/i.test(JSON.stringify(res.body)),
      'La respuesta del error expone detalles internos.'
    );

    const { rows: despues } = await db.query<{ total: string }>(
      'SELECT COUNT(*)::text AS total FROM pedidos'
    );
    assert.equal(
      Number(despues[0].total),
      Number(antes[0].total),
      'Se creó un pedido con cantidad negativa pese al rechazo.'
    );
  });

  test('no se aceptan cantidades no numéricas', async () => {
    const producto = await productoPorNombre('Espresso Pocillo Colombia');
    const { rows: antes } = await db.query<{ total: string }>(
      'SELECT COUNT(*)::text AS total FROM pedidos'
    );
    const res = await agente().post('/graphql').send({
      query: `
        mutation SeguridadCantidadTexto($input: NuevoPedidoInput!) {
          crearPedido(input: $input) { id total }
        }
      `,
      variables: {
        input: {
          mesaId: 1,
          items: [{ productoId: String(producto.id), cantidad: 'muchos' }],
        },
      },
    });

    const errores = res.body.errors || [];
    assert.ok(errores.length > 0, 'La API aceptó una cantidad no numérica.');
    assert.ok(
      errores[0].extensions?.code === 'BAD_USER_INPUT' ||
        errores[0].extensions?.code === 'GRAPHQL_VALIDATION_FAILED',
      `La respuesta debería ser BAD_USER_INPUT o GRAPHQL_VALIDATION_FAILED, fue ${errores[0].extensions?.code}`
    );

    const { rows: despues } = await db.query<{ total: string }>(
      'SELECT COUNT(*)::text AS total FROM pedidos'
    );
    assert.equal(
      Number(despues[0].total),
      Number(antes[0].total),
      'Se creó un pedido con una cantidad inválida pese al rechazo.'
    );
  });

  test('no se aceptan reseñas sin límite de longitud', async () => {
    const res = await agente().post('/api/comentarios').send({
      autor: MARCA_PRUEBA,
      texto: 'A'.repeat(5000),
      calificacion: 5,
    });

    if (res.status === 201) {
      assert.ok(
        (res.body.texto || '').length <= 1000,
        `Se guardó una reseña de ${(res.body.texto || '').length} caracteres: falta el límite de longitud en el servidor.`
      );
    } else {
      assert.ok(
        res.status >= 400 && res.status < 500,
        `La API respondió ${res.status} en vez de rechazar la reseña.`
      );
    }
  });

  test('no se aceptan archivos ejecutables ni se escribe fuera de uploads', async () => {
    await crearUsuarioDePrueba('sec_upload', 'Sec_Clave_2024!', 'admin');
    const { cookies } = await autenticar('sec_upload', 'Sec_Clave_2024!');
    const info = await obtenerTokenCsrf(conSesion(cookies));
    const http = conSesion(unirCookies(cookies, info ? info.cookies : ''));
    const token = info ? info.token : '';

    const contenido = Buffer.from('<script>alert(1)</script>').toString('base64');

    const res = await http
      .post('/api/admin/subir-archivo', { nombre: 'prueba.html', contenidoBase64: contenido })
      .set('X-CSRF-Token', token);

    if (res.status === 200) {
      assert.ok(
        !/\.html?($|\?)/i.test(res.body.url || ''),
        `Se aceptó un archivo .html y se sirvió como ${res.body.url}: se puede ejecutar HTML desde el propio origen.`
      );
      assert.ok(
        !/\.\./.test(res.body.url || ''),
        `La URL de la subida contiene rutas relativas: ${res.body.url}`
      );
    } else {
      assert.ok(
        res.status >= 400 && res.status < 500,
        `La API respondió ${res.status} en vez de rechazar el archivo.`
      );
    }

    // Path traversal: el nombre del cliente no puede escribir fuera de uploads.
    const nombreMalicioso = '../../pwned-prueba.html';
    await http
      .post('/api/admin/subir-archivo', {
        nombre: nombreMalicioso,
        contenidoBase64: contenido,
      })
      .set('X-CSRF-Token', token);

    const posibles = [
      path.join(__dirname, '..', '..', 'pwned-prueba.html'),
      path.join(__dirname, '..', '..', '..', 'pwned-prueba.html'),
      path.join(path.sep, 'pwned-prueba.html'),
    ];
    for (const destino of posibles) {
      assert.ok(
        !fs.existsSync(destino),
        `La subida con path traversal escribió fuera de la carpeta uploads: ${destino}`
      );
    }
  });
});

/* ====================== 5. AUTENTICACIÓN Y SESIONES ====================== */

describe('Seguridad · Autenticación y sesiones', () => {
  before(async () => {
    await prepararBase();
  });

  after(async () => {
    await limpiarDatosDePrueba();
  });

  test('las contraseñas NO se guardan en texto plano', async () => {
    const { rows } = await db.query('SELECT username, password FROM usuarios');

    const enClaro = rows.filter(
      (u) => typeof u.password !== 'string' || !/^\$2[aby]\$\d{2}\$/.test(u.password)
    );

    assert.equal(
      enClaro.length,
      0,
      `Contraseñas sin hashear: ${enClaro.map((u) => u.username).join(', ')}. ` +
        'Usá bcryptjs (bcrypt.hash / bcrypt.compare). Si la base ya tenía las contraseñas en claro, ' +
        'regenerala con `docker compose down -v && docker compose up -d` o hacé que la carga inicial ' +
        'actualice los hashes.'
    );
  });

  test('la cookie de sesión lleva HttpOnly, Secure y SameSite', async () => {
    await crearUsuarioDePrueba('sec_cookie', 'Sec_Clave_2024!', 'barista');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'sec_cookie', password: 'Sec_Clave_2024!' });

    const cookie = cookieCruda(res);
    assert.ok(/HttpOnly/i.test(cookie), `La cookie de sesión no tiene HttpOnly: ${cookie}`);
    assert.ok(/SameSite/i.test(cookie), `La cookie de sesión no tiene SameSite: ${cookie}`);

    // La bandera Secure tiene que estar configurada. En producción se envía
    // siempre; en desarrollo se activa por entorno, para que la demo local
    // (curl / Postman) siga funcionando sobre HTTP plano.
    if (process.env.NODE_ENV === 'production') {
      assert.ok(/Secure/i.test(cookie), `La cookie de sesión no tiene Secure: ${cookie}`);
    } else {
      const fuente = fs.readFileSync(
        path.join(__dirname, '..', 'src', 'middleware', 'sesion.ts'),
        'utf8'
      );
      assert.ok(
        /secure\s*:/.test(fuente),
        'La cookie de sesión no configura la bandera Secure (src/middleware/sesion.ts).'
      );
    }
  });

  test('el identificador de sesión es aleatorio y no predecible', async () => {
    await crearUsuarioDePrueba('sec_sid', 'Sec_Clave_2024!', 'barista');

    const ids = [];
    for (let i = 0; i < 3; i++) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'sec_sid', password: 'Sec_Clave_2024!' });
      ids.push(valorSid(cookieCruda(res)));
    }

    assert.equal(
      new Set(ids).size,
      3,
      `Dos sesiones comparten identificador: ${ids.join(', ')}`
    );

    ids.forEach((id) => {
      assert.ok(id, 'No se pudo leer el identificador de la cookie de sesión.');
      assert.ok(!/^\d+$/.test(id), `El identificador de sesión "${id}" es numérico: se adivina al instante.`);
      assert.ok(!/^sesion[-_]?\d+$/i.test(id), `El identificador de sesión "${id}" es un contador.`);
      assert.ok(id.length >= 16, `El identificador de sesión "${id}" es demasiado corto (${id.length} caracteres).`);
    });
  });

  test('el logout invalida la sesión en el servidor', async () => {
    await crearUsuarioDePrueba('sec_logout', 'Sec_Clave_2024!', 'barista');

    const { res: loginRes, cookies, sid } = await autenticar('sec_logout', 'Sec_Clave_2024!');
    assert.equal(loginRes.status, 200, 'No se pudo iniciar sesión con el usuario de prueba.');
    assert.ok(sid, 'No se pudo leer la cookie de sesión.');

    const antes = await request(app).get('/api/auth/yo').set('Cookie', `sid=${sid}`);
    assert.equal(antes.status, 200, 'La sesión no estaba activa antes del logout.');

    const info = await obtenerTokenCsrf(conSesion(cookies));
    await request(app)
      .post('/api/auth/logout')
      .set('Cookie', unirCookies(cookies, info ? info.cookies : ''))
      .set('X-CSRF-Token', info ? info.token : '')
      .send(info ? { _csrf: info.token } : {});

    const despues = await request(app).get('/api/auth/yo').set('Cookie', `sid=${sid}`);
    assert.equal(
      despues.status,
      401,
      'La sesión sigue viva en el servidor después del logout: hay que borrarla del almacén de sesiones, no sólo la cookie.'
    );
  });

  test('un usuario sin rol admin NO puede entrar al panel', async () => {
    const { res } = await crearUsuarioDePrueba('sec_autoriz', 'Sec_Clave_2024!', 'cliente');
    assert.equal(res.status, 200, 'No se pudo iniciar sesión con el usuario de prueba.');

    const { cookies } = await autenticar('sec_autoriz', 'Sec_Clave_2024!');
    const http = conSesion(cookies);

    for (const [metodo, ruta] of [
      ['get', '/api/admin/usuarios'],
      ['get', '/api/admin/productos'],
    ] as const) {
      const res = await http[metodo](ruta);
      assert.ok(
        res.status === 403 || res.status === 401,
        `Un usuario con rol "cliente" accedió a ${ruta} (status ${res.status}): falta el control de roles.`
      );
    }
  });

  test('un usuario NO puede cambiar su propio rol a admin', async () => {
    const { res, id } = await crearUsuarioDePrueba('sec_escalada', 'Sec_Clave_2024!', 'cliente');
    assert.equal(res.status, 200, 'No se pudo iniciar sesión con el usuario de prueba.');
    assert.ok(id, 'No se pudo obtener el id del usuario de prueba.');

    const { cookies } = await autenticar('sec_escalada', 'Sec_Clave_2024!');
    const http = conSesion(cookies);

    await http.put(`/api/admin/usuarios/${id}`, { rol: 'admin' });

    const { rows } = await db.query('SELECT rol FROM usuarios WHERE username = $1', ['sec_escalada']);
    assert.equal(
      rows[0].rol,
      'cliente',
      `El usuario se auto-asignó el rol "${rows[0].rol}": escalada de privilegios sin verificar el rol de quien lo pide.`
    );
  });
});

/* ====================== 6. INYECCIÓN DE COMANDOS ====================== */

describe('Seguridad · Inyección de comandos', () => {
  before(async () => {
    await prepararBase();
  });

  after(async () => {
    await limpiarDatosDePrueba();
  });

  test('el endpoint de conexión NO ejecuta el comando inyectado', async () => {
    await crearUsuarioDePrueba('sec_cmd', 'Sec_Clave_2024!', 'admin');
    const { cookies } = await autenticar('sec_cmd', 'Sec_Clave_2024!');
    const info = await obtenerTokenCsrf(conSesion(cookies));
    const http = conSesion(unirCookies(cookies, info ? info.cookies : ''));

    const marcador = 'INYECCION_DETECTADA';
    const res = await http
      .post('/api/admin/probar-conexion', { host: `127.0.0.1; echo ${marcador}` })
      .set('X-CSRF-Token', info ? info.token : '');

    const salida = `${res.body.salida || ''}\n${res.body.error || ''}`;
    assert.ok(
      !salida.includes(marcador),
      `El comando inyectado se ejecutó y devolvió "${marcador}". Usá spawn() con argumentos separados y shell:false, ` +
        'y validá el host contra una lista blanca.'
    );
  });

  test('el endpoint de conexión NO ejecuta un segundo comando encadenado', async () => {
    await crearUsuarioDePrueba('sec_cmd2', 'Sec_Clave_2024!', 'admin');
    const { cookies } = await autenticar('sec_cmd2', 'Sec_Clave_2024!');
    const info = await obtenerTokenCsrf(conSesion(cookies));
    const http = conSesion(unirCookies(cookies, info ? info.cookies : ''));

    const res = await http
      .post('/api/admin/probar-conexion', { host: '127.0.0.1 && id' })
      .set('X-CSRF-Token', info ? info.token : '');

    const salida = `${res.body.salida || ''}\n${res.body.error || ''}`;
    assert.ok(
      !salida.includes('uid='),
      `El comando "id" se ejecutó dentro del servidor: ${salida}`
    );
  });
});

/* =================== 7. CONFIGURACIÓN Y EXPOSICIÓN =================== */

describe('Seguridad · Configuración y exposición de información', () => {
  before(async () => {
    await prepararBase();
  });

  test('el endpoint de diagnóstico NO expone secretos', async () => {
    const res = await request(app).get('/api/_diagnostico');
    const texto = cuerpo(res);

    if (res.status === 200) {
      assert.ok(
        !/"password"\s*:/i.test(texto),
        `El diagnóstico expone contraseñas: ${texto.slice(0, 200)}`
      );
      assert.ok(
        !/DB_PASSWORD/.test(texto),
        'El diagnóstico expone el process.env completo (incluye DB_PASSWORD).'
      );
      assert.ok(
        !/postgres/.test(texto),
        'El diagnóstico expone las credenciales de la base de datos.'
      );
    } else {
      assert.ok(
        res.status === 401 || res.status === 403 || res.status === 404,
        `El endpoint de diagnóstico respondió ${res.status}: debería estar protegido o eliminado.`
      );
    }
  });

  test('la API NO devuelve stack traces al cliente', async () => {
    const res = await agente().post('/api/pedidos').send({
      mesa: '1',
      cliente: 'Prueba',
      items: [{ productoId: 999999, cantidad: 1 }],
    });
    const texto = cuerpo(res);

    assert.ok(!/"stack"/.test(texto), 'La respuesta incluye el stack trace del error.');
    assert.ok(
      !/\bat\s+\S+:\d+:\d+/.test(texto),
      `La respuesta incluye trazas de archivos: ${texto.slice(0, 200)}`
    );
  });

  test('el sitio envía cabeceras de seguridad', async () => {
    const res = await request(app).get('/');
    const headers = res.headers;

    assert.ok(
      headers['content-security-policy'],
      'Falta la cabecera Content-Security-Policy (probá helmet con contentSecurityPolicy).'
    );
    assert.ok(
      /nosniff/i.test(headers['x-content-type-options'] || ''),
      'Falta X-Content-Type-Options: nosniff.'
    );
    assert.ok(
      headers['x-frame-options'] || /frame-ancestors/i.test(headers['content-security-policy'] || ''),
      'Falta la protección contra clickjacking (X-Frame-Options o frame-ancestors).'
    );
    assert.ok(headers['referrer-policy'], 'Falta la cabecera Referrer-Policy.');
  });
});


describe('Seguridad · Profundidad de consultas GraphQL', () => {
  test('permite consultas de hasta 6 niveles', async () => {
      const respuesta = await agente().post('/graphql').send({
      query: `
        query {
          pedidos {
            mesa {
              pedidos {
                mesa {
                  pedidos {
                    id
                  }
                }
              }
            }
          }
        }
      `,
    });

    const errores = respuesta.body.errors;

    assert.ok(
      !errores?.some((error: { message: string }) =>
  error.message.includes('profundidad máxima')
)
    );
  });

  test('rechaza consultas que superan los 6 niveles', async () => {
    const respuesta = await agente().post('/graphql').send({
  query: `
        query {
          pedidos {
            mesa {
              pedidos {
                mesa {
                  pedidos {
                    mesa {
                      pedidos {
                        id
                      }
                    }
                  }
                }
              }
            }
          }
        }
      `,
    });

    const errores = respuesta.body.errors;

    assert.ok(errores?.some((error: { message: string }) =>
      error.message.includes('profundidad máxima')
  ));
});
});

describe('Seguridad · Falla 31 · Errores GraphQL', () => {
  test('GraphQL NO expone stack traces ni detalles internos', async () => {
    const respuesta = await agente().post('/graphql').send({
      query: `
        query {
          campoInexistente
        }
      `,
    });

    const texto = JSON.stringify(respuesta.body);

    assert.ok(!/"stack"/i.test(texto), 'GraphQL expone un stack trace.');
    assert.ok(!/node_modules|\/app\/src\//i.test(texto), 'GraphQL expone rutas internas.');
    assert.ok(!/SELECT\s+.*FROM|INSERT\s+INTO|UPDATE\s+.*SET/i.test(texto), 'GraphQL expone consultas SQL.');
  });

  test('Producción oculta las sugerencias de campos del esquema', () => {
  const codigo = `
    import("./src/app.ts").then(async ({ apolloServer }) => {
      try {
        const respuesta = await apolloServer.executeOperation(
          { query: "{ resena { id } }" },
          { contextValue: { usuario: null } }
        );
        console.log(JSON.stringify(respuesta.body));
      } finally {
        await apolloServer.stop();
      }
    });
  `;

  const salida = execFileSync(
    process.execPath,
    ['--import', 'tsx', '-e', codigo],
    {
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'production' },
    }
  );

  assert.ok(
    !/Did you mean|¿Quisiste decir/i.test(salida),
    'Producción está mostrando sugerencias del esquema.'
  );
  assert.ok(
    salida.includes('GRAPHQL_VALIDATION_FAILED'),
    'La consulta inválida no fue rechazada.'
  );
});

});

describe('Seguridad · Falla 30 · Autorización por campo', () => {
  let idPedidoPrueba: string;

  function contextoPrueba(usuario: UsuarioSesion | null): ContextoGraphQL {
    return {
      req: {} as unknown as Request,
      res: {} as unknown as Response,
      usuario,
      sesion: usuario
        ? { usuario, creadaEn: Date.now(), expiraEn: Date.now() + 30 * 60 * 1000 }
        : null,
      loaders: crearLoaders(),
    };
  }

  const cliente: UsuarioSesion = { id: 20, username: 'cliente_test', rol: 'cliente', nombre: 'Cliente' };
  const barista: UsuarioSesion = { id: 10, username: 'barista_test', rol: 'barista', nombre: 'Barista' };

  const QUERY_PEDIDO_CON_MESA = `
    query VerPedido($id: ID!) {
      pedido(id: $id) {
        estado
        mesa {
          numero
          pedidos { id estado }
        }
      }
    }
  `;

  before(async () => {
    await db.query(
      `INSERT INTO pedidos (mesa, cliente, estado, total)
       VALUES ('9', $1, 'abierto', 100), ('9', $1, 'listo', 200)`,
      [MARCA_PRUEBA]
    );
    const { rows } = await db.query<{ id: number }>(
      `SELECT id FROM pedidos WHERE mesa = '9' AND cliente = $1
       ORDER BY id ASC LIMIT 1`,
      [MARCA_PRUEBA]
    );
    idPedidoPrueba = String(rows[0].id);
  });

  after(async () => {
    await db.query('DELETE FROM pedidos WHERE cliente = $1', [MARCA_PRUEBA]);
  });

  test('CA-1: un visitante anónimo NO ve los pedidos de una mesa desde pedido(id)', async () => {
    const res = await agente().post('/graphql').send({
      query: QUERY_PEDIDO_CON_MESA,
      variables: { id: idPedidoPrueba },
    });

    const errores = res.body.errors || [];
    assert.ok(errores.length > 0, 'La query pública devolvió los pedidos de la mesa sin sesión.');
    assert.equal(errores[0].extensions?.code, 'UNAUTHENTICATED');
    assert.ok(
      !res.body.data?.pedido?.mesa?.pedidos,
      'La respuesta filtró los pedidos privados de la mesa.'
    );
  });

  test('CA-2: un CLIENTE logueado tampoco los ve', async () => {
    const res = await apolloServer.executeOperation(
      { query: QUERY_PEDIDO_CON_MESA, variables: { id: idPedidoPrueba } },
      { contextValue: contextoPrueba(cliente) }
    );
    assert.equal(res.body.kind, 'single');
    const errores = res.body.singleResult.errors || [];
    assert.ok(errores.length > 0, 'Un cliente logueado accedió a los pedidos de la mesa.');
    assert.equal(errores[0].extensions?.code, 'FORBIDDEN');
  });

  test('CA-3: el personal sí consulta los pedidos de la mesa', async () => {
    for (const usuario of [barista]) {
      const res = await apolloServer.executeOperation(
        { query: QUERY_PEDIDO_CON_MESA, variables: { id: idPedidoPrueba } },
        { contextValue: contextoPrueba(usuario) }
      );
      assert.equal(res.body.kind, 'single');
      assert.equal(res.body.singleResult.errors, undefined);
      const mesa = (res.body.singleResult.data as {
        pedido: { mesa: { pedidos: Array<{ estado: string }> } | null } | null;
      }).pedido?.mesa;
      assert.equal(mesa?.pedidos.length, 2);
    }
  });

  test('CA-4: un pedido sin mesa sigue siendo consultable por anónimos', async () => {
    const res = await agente().post('/graphql').send({
      query: `
        mutation Crear($input: NuevoPedidoInput!) {
          crearPedido(input: $input) { id }
        }
      `,
      variables: {
        input: { items: [{ productoId: '1', cantidad: 1 }] },
      },
    });
    const id = res.body.data?.crearPedido?.id as string | undefined;
    assert.ok(id, 'No se pudo crear el pedido para retirar.');

    const resPedido = await agente().post('/graphql').send({
      query: `
        query PedidoSinMesa($id: ID!) {
          pedido(id: $id) { estado mesa { numero } }
        }
      `,
      variables: { id },
    });
    assert.equal(resPedido.body.errors, undefined);
    assert.equal(resPedido.body.data?.pedido?.mesa, null);
  });
});

describe('Seguridad · Falla 32 · Límite de tamaño del body', () => {
  test('CA-5: un body mayor a 100 KB se rechaza con 413', async () => {
    const res = await agente().post('/graphql').send({
      query: 'query Relleno($x: String) { yo { id } }',
      variables: { x: 'a'.repeat(150 * 1024) },
    });

    assert.equal(res.status, 413, `Se esperaba 413 y llegó ${res.status}.`);
    assert.ok(res.body && typeof res.body.error === 'string', 'La respuesta de error no es JSON limpia.');
    const texto = JSON.stringify(res.body);
    assert.ok(!/"stack"/i.test(texto), 'La respuesta del 413 expone el stack.');
  });

  test('CA-6: un body dentro del límite se procesa normalmente', async () => {
    const res = await agente().post('/graphql').send({
      query: 'query { yo { id } }',
      variables: {},
    });

    assert.notEqual(res.status, 413);
    assert.ok(res.body && 'data' in res.body, 'La consulta chica no se procesó.');
  });
});