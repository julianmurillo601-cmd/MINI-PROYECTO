# API HTTP de Biblioteca

API construida con Node.js y TypeScript (módulo nativo `node:http`, sin
Express ni librerías de enrutamiento) para gestionar libros en memoria.

## Requisitos

- Node.js LTS (>= 20)
- npm

## Instalación

```bash
npm install
```

## Desarrollo

```bash
npm run dev
```

El servidor queda disponible en `http://localhost:3000`.

## Verificación y compilación

```bash
npm run check
```

Ejecuta `typecheck` (sin emitir archivos) y luego `build` (compila `src`
hacia `dist`).

## Producción local

```bash
npm run build
npm start
```

## Modelo de datos

```ts
interface Book {
  id: number;
  title: string;
  author: string;
  publicationYear: number;
  available: boolean;
}
```

## Endpoints

| Método | Ruta                       | Propósito                          | Éxito |
| ------ | -------------------------- | ----------------------------------- | ----- |
| GET    | `/api/health`               | Verificar disponibilidad del server | 200   |
| GET    | `/api/books`                 | Listar todos los libros             | 200   |
| GET    | `/api/books?author=...`      | Filtrar por autor (parcial, sin distinguir mayúsculas) | 200 |
| GET    | `/api/books?available=true`  | Filtrar por disponibilidad          | 200   |
| GET    | `/api/books/:bookId`         | Consultar un libro por id           | 200   |
| POST   | `/api/books`                 | Crear un libro                      | 201   |
| PATCH  | `/api/books/:bookId`         | Actualizar parcialmente un libro    | 200   |
| DELETE | `/api/books/:bookId`         | Eliminar un libro                   | 204   |

Ver el detalle completo de contratos en [`docs/endpoints.md`](docs/endpoints.md).

## Ejemplos

### GET - listar con filtros

```bash
curl -i "http://localhost:3000/api/books?author=martin&available=true"
```

### POST - crear un libro

```bash
curl -i -X POST http://localhost:3000/api/books \
  -H "Content-Type: application/json" \
  -d '{"title":"Refactoring","author":"Martin Fowler","publicationYear":1999,"available":true}'
```

### PATCH - actualización parcial

```bash
curl -i -X PATCH http://localhost:3000/api/books/1 \
  -H "Content-Type: application/json" \
  -d '{"available":false}'
```

### DELETE - eliminar

```bash
curl -i -X DELETE http://localhost:3000/api/books/1
```

## Reglas de negocio implementadas

- `id` es autogenerado por el servidor; el cliente nunca puede establecerlo.
- `title` y `author` son obligatorios y se normalizan con `trim()`.
- `publicationYear` debe ser un entero entre 1450 y el año actual.
- `available` debe ser booleano.
- `PATCH` exige al menos un campo permitido (`title`, `author`,
  `publicationYear`, `available`) y rechaza cualquier intento de modificar `id`.
- `DELETE` responde `204` sin body.
- Cualquier ruta no reconocida responde `404` en formato JSON.

## Limitaciones

Los datos se almacenan en un arreglo en memoria: **se pierden cada vez que el
servidor se reinicia**. Esta versión no usa base de datos ni Express, por
diseño pedagógico del Módulo 1.

## Autor

Nombre del estudiante o integrantes.
