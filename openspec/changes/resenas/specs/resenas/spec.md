# Especificación: Reseñas

## Purpose

Permitir que los usuarios consulten las reseñas publicadas y que los usuarios autenticados puedan compartir sus opiniones mediante una puntuación y un texto, garantizando la validación de los datos y la visualización segura del contenido.

## ADDED Requirements

### Requirement: Consulta pública de reseñas

El sistema MUST permitir que cualquier usuario consulte las reseñas existentes sin necesidad de iniciar sesión.

#### Scenario: Consulta exitosa de reseñas
- **WHEN** un usuario solicita la lista de reseñas mediante GraphQL
- **THEN** el sistema devuelve las reseñas existentes con sus datos correspondientes.

#### Scenario: Consulta sin reseñas
- **WHEN** un usuario consulta las reseñas y no existen registros
- **THEN** el sistema devuelve una lista vacía.

### Requirement: Creación autenticada de reseñas

El sistema MUST permitir la creación de reseñas únicamente a usuarios que tengan una sesión autenticada.

#### Scenario: Creación exitosa
- **WHEN** un usuario autenticado envía una reseña con texto y puntaje válidos
- **THEN** el sistema guarda la reseña y devuelve los datos correspondientes.

#### Scenario: Usuario no autenticado
- **WHEN** un usuario sin sesión intenta crear una reseña
- **THEN** el sistema rechaza la operación y no guarda ningún registro.

### Requirement: Validación del contenido de las reseñas

El sistema MUST aceptar únicamente reseñas cuyo texto tenga entre 1 y 500 caracteres y cuyo puntaje sea un número entero entre 1 y 5.

#### Scenario: Texto vacío
- **WHEN** un usuario intenta crear una reseña sin texto
- **THEN** el sistema rechaza la operación.

#### Scenario: Texto demasiado largo
- **WHEN** un usuario envía una reseña con más de 500 caracteres
- **THEN** el sistema rechaza la operación.

#### Scenario: Puntaje fuera de rango
- **WHEN** un usuario envía un puntaje menor que 1 o mayor que 5
- **THEN** el sistema rechaza la operación.

#### Scenario: Puntaje no entero
- **WHEN** un usuario envía un puntaje que no es un número entero
- **THEN** el sistema rechaza la operación.

### Requirement: Protección contra XSS en reseñas

El sistema MUST conservar el texto original de las reseñas y mostrarlo como contenido de texto, sin ejecutar código HTML o JavaScript enviado por los usuarios.

#### Scenario: Reseña con contenido HTML o JavaScript
- **WHEN** una reseña contiene etiquetas HTML o código JavaScript
- **THEN** el contenido se muestra como texto y no se ejecuta en el navegador.