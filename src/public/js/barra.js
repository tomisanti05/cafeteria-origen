(function () {
  'use strict';

  var INTERVALO_REFRESCO_MS = 10000;
  var ROLES_AUTORIZADOS = ['BARISTA', 'MOZO', 'ADMIN'];
  var temporizadorRefresco = null;

  var QUERY_SESION = [
    'query SesionBarra {',
    '  yo {',
    '    id',
    '    usuario',
    '    rol',
    '  }',
    '}',
  ].join('\n');

  var MUTATION_LOGIN = [
    'mutation LoginBarra($usuario: String!, $contrasena: String!) {',
    '  login(usuario: $usuario, contrasena: $contrasena) {',
    '    id',
    '    usuario',
    '    rol',
    '  }',
    '}',
  ].join('\n');

  var MUTATION_LOGOUT = [
    'mutation LogoutBarra {',
    '  logout',
    '}',
  ].join('\n');

  var QUERY_COLA_BARRA = [
    'query ColaBarra {',
    '  pendientes: pedidos(estado: PENDIENTE) {',
    '    id',
    '    estado',
    '    creadoEn',
    '    mesa {',
    '      numero',
    '    }',
    '    items {',
    '      cantidad',
    '      producto {',
    '        nombre',
    '      }',
    '    }',
    '  }',
    '  enPreparacion: pedidos(estado: EN_PREPARACION) {',
    '    id',
    '    estado',
    '    creadoEn',
    '    mesa {',
    '      numero',
    '    }',
    '    items {',
    '      cantidad',
    '      producto {',
    '        nombre',
    '      }',
    '    }',
    '  }',
    '}',
  ].join('\n');

  var MUTATION_CAMBIAR_ESTADO = [
    'mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) {',
    '  cambiarEstadoPedido(id: $id, estado: $estado) {',
    '    id',
    '    estado',
    '  }',
    '}',
  ].join('\n');

  var vistaLogin = document.getElementById('vista-login');
  var vistaCola = document.getElementById('vista-cola');
  var barraUsuario = document.getElementById('barra-usuario');
  var formLogin = document.getElementById('form-login');
  var inputUsuario = document.getElementById('login-usuario');
  var inputContrasena = document.getElementById('login-contrasena');
  var loginFeedback = document.getElementById('login-feedback');
  var colaFeedback = document.getElementById('cola-feedback');
  var listaPendientes = document.getElementById('lista-pendientes');
  var listaPreparacion = document.getElementById('lista-preparacion');
  var btnRefrescar = document.getElementById('btn-refrescar');
  var btnLogout = document.getElementById('btn-logout');

  function mostrarFeedback(elemento, mensaje, esError) {
    elemento.textContent = mensaje || '';
    elemento.style.color = esError ? '#b42318' : '#1f6e43';
  }

  function limpiarElemento(elemento) {
    while (elemento.firstChild) {
      elemento.removeChild(elemento.firstChild);
    }
  }

  function detenerRefresco() {
    if (temporizadorRefresco !== null) {
      clearInterval(temporizadorRefresco);
      temporizadorRefresco = null;
    }
  }

  function iniciarRefresco() {
    detenerRefresco();
    temporizadorRefresco = setInterval(function () {
      cargarCola();
    }, INTERVALO_REFRESCO_MS);
  }

  function mostrarLogin() {
    detenerRefresco();
    vistaCola.hidden = true;
    vistaLogin.hidden = false;
    barraUsuario.textContent = '';
  }

  function mostrarCola(usuario) {
    vistaLogin.hidden = true;
    vistaCola.hidden = false;
    barraUsuario.textContent = usuario.usuario + ' (' + usuario.rol + ')';
    cargarCola();
    iniciarRefresco();
  }

  function avanzarEstado(pedidoId, nuevoEstado) {
    mostrarFeedback(colaFeedback, '', false);
    window
      .consultar(MUTATION_CAMBIAR_ESTADO, { id: String(pedidoId), estado: nuevoEstado })
      .then(function () {
        mostrarFeedback(colaFeedback, 'Pedido #' + pedidoId + ' actualizado a ' + nuevoEstado + '.', false);
        return cargarCola();
      })
      .catch(function (err) {
        mostrarFeedback(colaFeedback, err.message || 'No se pudo actualizar el pedido.', true);
      });
  }

  function crearTarjetaPedido(pedido, tipo) {
    var card = document.createElement('article');
    card.className = 'card pedido-card' + (tipo === 'EN_PREPARACION' ? ' en-preparacion' : '');
    card.setAttribute('data-pedido-id', String(pedido.id));

    var header = document.createElement('div');
    header.className = 'pedido-header';

    var titulo = document.createElement('strong');
    var destino = pedido.mesa && pedido.mesa.numero ? 'Mesa ' + pedido.mesa.numero : 'Para retirar';
    titulo.textContent = 'Pedido #' + pedido.id + ' · ' + destino;

    var badge = document.createElement('span');
    badge.className = 'muted small';
    badge.textContent = pedido.estado;

    header.appendChild(titulo);
    header.appendChild(badge);
    card.appendChild(header);

    var lista = document.createElement('ul');
    lista.className = 'pedido-items';
    var items = Array.isArray(pedido.items) ? pedido.items : [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var li = document.createElement('li');
      var nombreProd = item.producto && item.producto.nombre ? item.producto.nombre : 'Producto';
      li.textContent = item.cantidad + 'x ' + nombreProd;
      lista.appendChild(li);
    }
    card.appendChild(lista);

    var acciones = document.createElement('div');
    acciones.className = 'pedido-acciones';

    if (tipo === 'PENDIENTE') {
      var btnPreparar = document.createElement('button');
      btnPreparar.type = 'button';
      btnPreparar.className = 'btn btn-primary';
      btnPreparar.textContent = 'Iniciar preparación';
      btnPreparar.addEventListener('click', function () {
        avanzarEstado(pedido.id, 'EN_PREPARACION');
      });
      acciones.appendChild(btnPreparar);

      var btnCancelar = document.createElement('button');
      btnCancelar.type = 'button';
      btnCancelar.className = 'btn btn-ghost';
      btnCancelar.textContent = 'Cancelar';
      btnCancelar.addEventListener('click', function () {
        avanzarEstado(pedido.id, 'CANCELADO');
      });
      acciones.appendChild(btnCancelar);
    } else if (tipo === 'EN_PREPARACION') {
      var btnListo = document.createElement('button');
      btnListo.type = 'button';
      btnListo.className = 'btn btn-primary';
      btnListo.textContent = 'Marcar listo';
      btnListo.addEventListener('click', function () {
        avanzarEstado(pedido.id, 'LISTO');
      });
      acciones.appendChild(btnListo);
    }

    card.appendChild(acciones);
    return card;
  }

  function renderizarColumna(contenedor, pedidos, tipo, mensajeVacio) {
    limpiarElemento(contenedor);
    if (!pedidos || pedidos.length === 0) {
      var vacio = document.createElement('p');
      vacio.className = 'muted';
      vacio.textContent = mensajeVacio;
      contenedor.appendChild(vacio);
      return;
    }

    for (var i = 0; i < pedidos.length; i++) {
      contenedor.appendChild(crearTarjetaPedido(pedidos[i], tipo));
    }
  }

  function cargarCola() {
    return window
      .consultar(QUERY_COLA_BARRA, {})
      .then(function (data) {
        renderizarColumna(
          listaPendientes,
          data.pendientes || [],
          'PENDIENTE',
          'No hay pedidos pendientes.'
        );
        renderizarColumna(
          listaPreparacion,
          data.enPreparacion || [],
          'EN_PREPARACION',
          'No hay pedidos en preparación.'
        );
      })
      .catch(function (err) {
        mostrarFeedback(colaFeedback, err.message || 'Error al cargar la cola de pedidos.', true);
      });
  }

  formLogin.addEventListener('submit', function (evento) {
    evento.preventDefault();
    mostrarFeedback(loginFeedback, '', false);

    var usuario = inputUsuario.value.trim();
    var contrasena = inputContrasena.value;

    window
      .consultar(MUTATION_LOGIN, { usuario: usuario, contrasena: contrasena })
      .then(function (data) {
        var u = data && data.login;
        if (!u || ROLES_AUTORIZADOS.indexOf(u.rol) === -1) {
          mostrarFeedback(loginFeedback, 'Tu rol no tiene acceso a la cola de barra.', true);
          return;
        }
        inputContrasena.value = '';
        mostrarCola(u);
      })
      .catch(function (err) {
        mostrarFeedback(loginFeedback, err.message || 'No se pudo iniciar sesión.', true);
      });
  });

  btnRefrescar.addEventListener('click', function () {
    mostrarFeedback(colaFeedback, '', false);
    cargarCola();
  });

  btnLogout.addEventListener('click', function () {
    window
      .consultar(MUTATION_LOGOUT, {})
      .catch(function () {
        return null;
      })
      .then(function () {
        mostrarLogin();
      });
  });

  window
    .consultar(QUERY_SESION, {})
    .then(function (data) {
      var u = data && data.yo;
      if (u && ROLES_AUTORIZADOS.indexOf(u.rol) !== -1) {
        mostrarCola(u);
      } else {
        mostrarLogin();
      }
    })
    .catch(function () {
      mostrarLogin();
    });
})();
