/**
 * RFC 7807 problem responses. Every route failure in this project goes through
 * here so clients always see the same shape and never a stack trace.
 */

export type ProblemDetail = {
  status: number;
  title: string;
  detail?: string;
  /** Field level messages for form feedback. */
  errors?: Record<string, string[]>;
  type?: string;
};

export function problemResponse(problem: ProblemDetail): Response {
  return Response.json(
    {
      type: problem.type ?? "about:blank",
      title: problem.title,
      status: problem.status,
      ...(problem.detail ? { detail: problem.detail } : {}),
      ...(problem.errors ? { errors: problem.errors } : {}),
    },
    {
      status: problem.status,
      headers: { "content-type": "application/problem+json; charset=utf-8" },
    },
  );
}

export function badRequest(
  detail: string,
  errors?: Record<string, string[]>,
): Response {
  return problemResponse({ status: 400, title: "Datos inválidos", detail, errors });
}

export function unauthorized(detail: string): Response {
  return problemResponse({ status: 401, title: "Token inválido", detail });
}

export function forbidden(detail: string): Response {
  return problemResponse({ status: 403, title: "Acceso denegado", detail });
}

export function notFound(detail: string): Response {
  return problemResponse({ status: 404, title: "No encontrado", detail });
}

export function tooManyRequests(detail: string, retryAfterSeconds: number): Response {
  return Response.json(
    {
      type: "about:blank",
      title: "Demasiados intentos",
      status: 429,
      detail,
    },
    {
      status: 429,
      headers: {
        "content-type": "application/problem+json; charset=utf-8",
        "retry-after": String(retryAfterSeconds),
      },
    },
  );
}

export function upstreamUnavailable(detail: string): Response {
  return problemResponse({
    status: 503,
    title: "Servicio no disponible",
    detail,
  });
}

/** Flattens a Zod error into the field map used above. */
export function fieldErrors(issues: { path: PropertyKey[]; message: string }[]): Record<string, string[]> {
  const errors: Record<string, string[]> = {};

  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_";
    errors[key] = [...(errors[key] ?? []), issue.message];
  }

  return errors;
}
