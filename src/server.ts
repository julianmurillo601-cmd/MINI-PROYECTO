import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { URL } from "node:url";

/* ------------------------------------------------------------------ */
/* Modelo de datos                                                    */
/* ------------------------------------------------------------------ */

interface Book {
  id: number;
  title: string;
  author: string;
  publicationYear: number;
  available: boolean;
}

const PORT = Number(process.env.PORT ?? 3000);

const books: Book[] = [
  {
    id: 1,
    title: "Clean Code",
    author: "Robert C. Martin",
    publicationYear: 2008,
    available: true,
  },
  {
    id: 2,
    title: "The Pragmatic Programmer",
    author: "Andrew Hunt y David Thomas",
    publicationYear: 1999,
    available: false,
  },
];

let nextId =
  books.reduce((max, book) => Math.max(max, book.id), 0) + 1;

/* ------------------------------------------------------------------ */
/* Utilidades de respuesta                                            */
/* ------------------------------------------------------------------ */

function sendJson(
  response: ServerResponse,
  statusCode: number,
  payload: unknown,
): void {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(payload));
}

function sendValidationError(response: ServerResponse, message: string): void {
  sendJson(response, 400, {
    error: "VALIDATION_ERROR",
    message,
  });
}

function sendNotFoundBook(response: ServerResponse): void {
  sendJson(response, 404, {
    error: "BOOK_NOT_FOUND",
    message: "No existe un libro con el identificador solicitado",
  });
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (chunks.length === 0) {
    return {};
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf-8"));
}

/* ------------------------------------------------------------------ */
/* Validaciones                                                       */
/* ------------------------------------------------------------------ */

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isNonEmptyTrimmedString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

const CURRENT_YEAR = new Date().getFullYear();

function isValidPublicationYear(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1450 &&
    value <= CURRENT_YEAR
  );
}

function isValidBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

/**
 * Valida el segmento :bookId de la URL.
 * Devuelve el número si es un entero positivo válido, o null si no lo es.
 */
function parseBookId(rawId: string): number | null {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }
  return id;
}

/* ------------------------------------------------------------------ */
/* Handlers de endpoints                                              */
/* ------------------------------------------------------------------ */

function handleHealth(response: ServerResponse): void {
  sendJson(response, 200, {
    status: "ok",
    booksInMemory: books.length,
    timestamp: new Date().toISOString(),
  });
}

function handleListBooks(
  response: ServerResponse,
  searchParams: URLSearchParams,
): void {
  let result = books;

  if (searchParams.has("author")) {
    const authorFilter = searchParams.get("author") ?? "";
    const needle = authorFilter.trim().toLowerCase();
    result = result.filter((book) =>
      book.author.toLowerCase().includes(needle),
    );
  }

  if (searchParams.has("available")) {
    const availableFilter = searchParams.get("available");
    if (availableFilter !== "true" && availableFilter !== "false") {
      sendValidationError(
        response,
        "El filtro available solo acepta true o false",
      );
      return;
    }
    const wanted = availableFilter === "true";
    result = result.filter((book) => book.available === wanted);
  }

  sendJson(response, 200, { data: result, total: result.length });
}

function handleGetBookById(response: ServerResponse, rawId: string): void {
  const id = parseBookId(rawId);
  if (id === null) {
    sendValidationError(
      response,
      "El identificador del libro debe ser un entero positivo",
    );
    return;
  }

  const book = books.find((b) => b.id === id);
  if (!book) {
    sendNotFoundBook(response);
    return;
  }

  sendJson(response, 200, { data: book });
}

async function handleCreateBook(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const body = await readJsonBody(request);

  if (!isPlainObject(body)) {
    sendValidationError(response, "El body debe ser un objeto JSON");
    return;
  }

  const { title, author, publicationYear, available } = body;

  if (!isNonEmptyTrimmedString(title)) {
    sendValidationError(response, "El campo title es obligatorio");
    return;
  }
  if (!isNonEmptyTrimmedString(author)) {
    sendValidationError(response, "El campo author es obligatorio");
    return;
  }
  if (!isValidPublicationYear(publicationYear)) {
    sendValidationError(
      response,
      `El campo publicationYear debe ser un entero entre 1450 y ${CURRENT_YEAR}`,
    );
    return;
  }
  if (!isValidBoolean(available)) {
    sendValidationError(response, "El campo available debe ser booleano");
    return;
  }

  const newBook: Book = {
    id: nextId++,
    title: title.trim(),
    author: author.trim(),
    publicationYear,
    available,
  };

  books.push(newBook);
  sendJson(response, 201, { data: newBook });
}

const PATCHABLE_FIELDS = [
  "title",
  "author",
  "publicationYear",
  "available",
] as const;
type PatchableField = (typeof PATCHABLE_FIELDS)[number];

async function handleUpdateBook(
  request: IncomingMessage,
  response: ServerResponse,
  rawId: string,
): Promise<void> {
  const id = parseBookId(rawId);
  if (id === null) {
    sendValidationError(
      response,
      "El identificador del libro debe ser un entero positivo",
    );
    return;
  }

  const book = books.find((b) => b.id === id);
  if (!book) {
    sendNotFoundBook(response);
    return;
  }

  const body = await readJsonBody(request);
  if (!isPlainObject(body)) {
    sendValidationError(response, "El body debe ser un objeto JSON");
    return;
  }

  const receivedKeys = Object.keys(body);
  if (receivedKeys.length === 0) {
    sendValidationError(
      response,
      "El body debe incluir al menos un campo para actualizar",
    );
    return;
  }

  if ("id" in body) {
    sendValidationError(response, "No está permitido modificar el campo id");
    return;
  }

  for (const key of receivedKeys) {
    if (!PATCHABLE_FIELDS.includes(key as PatchableField)) {
      sendValidationError(
        response,
        `El campo ${key} no es un campo editable válido`,
      );
      return;
    }
  }

  if ("title" in body && !isNonEmptyTrimmedString(body.title)) {
    sendValidationError(response, "El campo title debe ser un texto no vacío");
    return;
  }
  if ("author" in body && !isNonEmptyTrimmedString(body.author)) {
    sendValidationError(
      response,
      "El campo author debe ser un texto no vacío",
    );
    return;
  }
  if (
    "publicationYear" in body &&
    !isValidPublicationYear(body.publicationYear)
  ) {
    sendValidationError(
      response,
      `El campo publicationYear debe ser un entero entre 1450 y ${CURRENT_YEAR}`,
    );
    return;
  }
  if ("available" in body && !isValidBoolean(body.available)) {
    sendValidationError(response, "El campo available debe ser booleano");
    return;
  }

  if (typeof body.title === "string") {
    book.title = body.title.trim();
  }
  if (typeof body.author === "string") {
    book.author = body.author.trim();
  }
  if (typeof body.publicationYear === "number") {
    book.publicationYear = body.publicationYear;
  }
  if (typeof body.available === "boolean") {
    book.available = body.available;
  }

  sendJson(response, 200, { data: book });
}

function handleDeleteBook(response: ServerResponse, rawId: string): void {
  const id = parseBookId(rawId);
  if (id === null) {
    sendValidationError(
      response,
      "El identificador del libro debe ser un entero positivo",
    );
    return;
  }

  const index = books.findIndex((b) => b.id === id);
  if (index === -1) {
    sendNotFoundBook(response);
    return;
  }

  books.splice(index, 1);
  response.writeHead(204);
  response.end();
}

/* ------------------------------------------------------------------ */
/* Servidor y enrutamiento                                            */
/* ------------------------------------------------------------------ */

const BOOK_DETAIL_PATTERN = /^\/api\/books\/([^/]+)$/;

const server = createServer(async (request, response) => {
  try {
    const method = request.method ?? "GET";
    const requestUrl = new URL(
      request.url ?? "/",
      `http://${request.headers.host ?? "localhost"}`,
    );
    const { pathname, searchParams } = requestUrl;

    if (method === "GET" && pathname === "/api/health") {
      handleHealth(response);
      return;
    }

    if (method === "GET" && pathname === "/api/books") {
      handleListBooks(response, searchParams);
      return;
    }

    if (method === "POST" && pathname === "/api/books") {
      await handleCreateBook(request, response);
      return;
    }

    const detailMatch = pathname.match(BOOK_DETAIL_PATTERN);
    if (detailMatch) {
      const rawId = detailMatch[1] ?? "";

      if (method === "GET") {
        handleGetBookById(response, rawId);
        return;
      }
      if (method === "PATCH") {
        await handleUpdateBook(request, response, rawId);
        return;
      }
      if (method === "DELETE") {
        handleDeleteBook(response, rawId);
        return;
      }
    }

    sendJson(response, 404, {
      error: "ROUTE_NOT_FOUND",
      message: "La ruta solicitada no existe",
      method,
      path: pathname,
    });
  } catch (error: unknown) {
    if (error instanceof SyntaxError) {
      sendJson(response, 400, {
        error: "INVALID_JSON",
        message: "El body contiene un JSON inválido",
      });
      return;
    }
    console.error("Error inesperado:", error);
    sendJson(response, 500, {
      error: "INTERNAL_SERVER_ERROR",
      message: "Ocurrió un error interno",
    });
  }
});

server.listen(PORT, () => {
  console.log(`Servidor disponible en http://localhost:${PORT}`);
});
