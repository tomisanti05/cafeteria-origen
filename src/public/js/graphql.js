/* =============================================================================
   Cafetería Origen — cliente GraphQL
   ============================================================================= */
(function (global) {
  'use strict';

  var ENDPOINT = '/graphql';

  function errorGraphQL(mensaje, errores, datos, status) {
    var error = new Error(mensaje);
    error.name = 'ErrorGraphQL';
    error.errors = errores;
    error.data = datos;
    error.status = status;
    return error;
  }

  function mensajeDeErrores(errores) {
    var mensajes = errores
      .map(function (error) {
        return error && typeof error.message === 'string' ? error.message.trim() : '';
      })
      .filter(function (mensaje) { return mensaje; });

    return mensajes.length > 0
      ? mensajes.join(' · ')
      : 'La operación GraphQL devolvió errores.';
  }

  function consultar(operacion, variables) {
    if (typeof operacion !== 'string' || !operacion.trim()) {
      return Promise.reject(new Error('La operación GraphQL es obligatoria.'));
    }

    var cuerpo = JSON.stringify({
      query: operacion,
      variables: variables || {},
    });

    return fetch(ENDPOINT, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: cuerpo,
    })
      .catch(function () {
        throw new Error('No se pudo conectar con el servidor.');
      })
      .then(function (respuesta) {
        return respuesta
          .json()
          .then(function (datos) {
            return { respuesta: respuesta, datos: datos };
          })
          .catch(function () {
            return { respuesta: respuesta, datos: null };
          });
      })
      .then(function (resultado) {
        var respuesta = resultado.respuesta;
        var datos = resultado.datos;
        var errores = datos && Array.isArray(datos.errors) ? datos.errors : [];

        // GraphQL puede devolver HTTP 200 con errors[]: se revisa antes del status.
        if (errores.length > 0) {
          throw errorGraphQL(
            mensajeDeErrores(errores),
            errores,
            datos && datos.data ? datos.data : null,
            respuesta.status
          );
        }

        if (!respuesta.ok) {
          throw errorGraphQL(
            'Error HTTP ' + respuesta.status + ' al consultar GraphQL.',
            [],
            null,
            respuesta.status
          );
        }

        if (!datos || typeof datos !== 'object' || !('data' in datos)) {
          throw errorGraphQL(
            'Respuesta inválida del servidor GraphQL.',
            [],
            null,
            respuesta.status
          );
        }

        return datos.data;
      });
  }

  global.consultar = consultar;
})(window);
