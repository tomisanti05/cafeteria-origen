/**
 * Documentos de las operaciones del menú. Son constantes: ningún valor del
 * usuario se interpola en el texto de la operación; todo viaja en
 * `variables` y llega al servidor (y a su SQL) parametrizado.
 *
 * `Menu` pide solo los campos con pantalla: id, tipo, nombre, tamanio,
 * variedad { nombre } y precio. Sin `gramosCafe` ni campos internos.
 */

export const OPERACION_MENU = /* GraphQL */ `
  query Menu {
    productos {
      id
      tipo
      nombre
      tamanio
      variedad {
        nombre
      }
      precio
    }
  }
`

export const OPERACION_ENVIAR_PEDIDO = /* GraphQL */ `
  mutation EnviarPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) {
      id
      estado
      total
      mesa {
        numero
      }
    }
  }
`

export const OPERACION_SEGUIR_PEDIDO = /* GraphQL */ `
  query SeguirPedido($id: ID!) {
    pedido(id: $id) {
      id
      estado
      total
      mesa {
        numero
      }
    }
  }
`
