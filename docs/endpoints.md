# Contratos de la API

## GET /api/health

Respuesta `200`:

```json
{
  "status": "ok",
  "booksInMemory": 2,
  "timestamp": "2026-08-09T19:00:00.000Z"
}
```

## GET /api/books

Query params opcionales:

- `author`: búsqueda parcial, insensible a mayúsculas/minúsculas.
- `available`: solo acepta `true` o `false`; cualquier otro valor responde `400`.

Respuesta `200`:

```json
{
  "data": [
    {
      "id": 1,
      "title": "Clean Code",
      "author": "Robert C. Martin",
      "publicationYear": 2008,
      "available": true
    }
  ],
  "total": 1
}
```

## GET /api/books/:bookId

- `bookId` debe ser un entero positivo (`400` si no lo es).
- `404` si el id es válido pero no existe ningún libro con ese id.

Respuesta `200`:

```json
{ "data": { "id": 1, "title": "Clean Code", "author": "Robert C. Martin", "publicationYear": 2008, "available": true } }
```

## POST /api/books

Body requerido:

```json
{
  "title": "Clean Code",
  "author": "Robert C. Martin",
  "publicationYear": 2008,
  "available": true
}
```

Reglas:

- `id` nunca se acepta del cliente; el servidor lo genera.
- `title` y `author`: string no vacío después de `trim()`.
- `publicationYear`: entero entre 1450 y el año actual.
- `available`: booleano.

Respuesta `201`:

```json
{ "data": { "id": 3, "title": "Clean Code", "author": "Robert C. Martin", "publicationYear": 2008, "available": true } }
```

## PATCH /api/books/:bookId

Body: uno o más de `title`, `author`, `publicationYear`, `available`.

Reglas:

- `404` si el libro no existe.
- `400` si el body está vacío.
- `400` si incluye `id` o cualquier propiedad no permitida.
- Solo se validan y actualizan los campos enviados; el resto se conserva.

Respuesta `200`: el libro actualizado completo, envuelto en `data`.

## DELETE /api/books/:bookId

- `400` si el id no es un entero positivo.
- `404` si el libro no existe.
- `204` sin body si la eliminación fue exitosa.

## Errores generales

| Código | Cuerpo típico |
| ------ | ------------- |
| 400 `VALIDATION_ERROR` | `{ "error": "VALIDATION_ERROR", "message": "..." }` |
| 400 `INVALID_JSON` | `{ "error": "INVALID_JSON", "message": "El body contiene un JSON inválido" }` |
| 404 `BOOK_NOT_FOUND` | `{ "error": "BOOK_NOT_FOUND", "message": "..." }` |
| 404 `ROUTE_NOT_FOUND` | `{ "error": "ROUTE_NOT_FOUND", "message": "...", "method": "GET", "path": "/x" }` |
| 500 `INTERNAL_SERVER_ERROR` | `{ "error": "INTERNAL_SERVER_ERROR", "message": "..." }` |
