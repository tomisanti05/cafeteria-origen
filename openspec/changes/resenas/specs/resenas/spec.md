
# Especificación: Reseñas

## Purpose

Permitir que los usuarios consulten las reseñas publicadas y que los usuarios autenticados puedan compartir sus opiniones mediante una puntuación y un texto, garantizando la validación de los datos y la visualización segura del contenido.

## ADDED Requirements

### Requirement: Consulta pública de reseñas

El sistema MUST permitir que cualquier usuario consulte las reseñas existentes sin necesidad de iniciar sesión.

#### Scenario: CA-1 — Consulta exitosa de reseñas

- **GIVEN** que existen reseñas registradas en el sistema
- **WHEN** un usuario solicita la lista de reseñas mediante GraphQL
- **THEN** el sistema devuelve las reseñas existentes con sus datos correspondientes.

#### Scenario: CA-2 — Consulta sin reseñas

- **GIVEN** que no existen reseñas registradas
- **WHEN** un usuario consulta las reseñas mediante GraphQL
- **THEN** el sistema devuelve una lista vacía.

### Requirement: Creación autenticada de reseñas

El sistema MUST permitir la creación de reseñas únicamente a usuarios que tengan una sesión autenticada.

#### Scenario: CA-3 — Creación exitosa

- **GIVEN** que el usuario tiene una sesión autenticada
- **WHEN** envía una reseña con texto y puntaje válidos
- **THEN** el sistema guarda la reseña y devuelve los datos correspondientes.

#### Scenario: CA-4 — Usuario no autenticado

- **GIVEN** que el usuario no tiene una sesión autenticada
- **WHEN** intenta crear una reseña mediante GraphQL
- **THEN** el sistema rechaza la operación y no guarda ningún registro.

### Requirement: Validación del contenido de las reseñas

El sistema MUST aceptar únicamente reseñas cuyo texto tenga entre 1 y 500 caracteres y cuyo puntaje sea un número entero entre 1 y 5.

#### Scenario: CA-5 — Texto vacío

- **GIVEN** que el usuario tiene una sesión autenticada
- **WHEN** intenta crear una reseña con el texto vacío
- **THEN** el sistema rechaza la operación y no guarda la reseña.

#### Scenario: CA-6 — Texto demasiado largo

- **GIVEN** que el usuario tiene una sesión autenticada
- **WHEN** envía una reseña cuyo texto supera los 500 caracteres
- **THEN** el sistema rechaza la operación y no guarda la reseña.

#### Scenario: CA-7 — Puntaje fuera de rango

- **GIVEN** que el usuario tiene una sesión autenticada
- **WHEN** envía una reseña con un puntaje menor que 1 o mayor que 5
- **THEN** el sistema rechaza la operación y no guarda la reseña.

#### Scenario: CA-8 — Puntaje no entero

- **GIVEN** que el usuario tiene una sesión autenticada
- **WHEN** intenta enviar un puntaje que no es un número entero
- **THEN** el sistema rechaza la operación y no guarda la reseña.

### Requirement: Protección contra XSS en reseñas

El sistema MUST conservar el texto original de las reseñas y mostrarlo como contenido de texto, sin ejecutar código HTML o JavaScript enviado por los usuarios.

#### Scenario: CA-9 — Reseña con contenido HTML o JavaScript

- **GIVEN** que existe una reseña cuyo texto contiene etiquetas HTML o código JavaScript
- **WHEN** un usuario consulta y visualiza esa reseña en el frontend
- **THEN** el sistema muestra el contenido como texto, conserva el texto original y no ejecuta código HTML o JavaScript.
