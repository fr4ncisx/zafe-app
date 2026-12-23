import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";

type ProblemBody = {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string[]>;
};

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<FastifyRequest>();
    const response = ctx.getResponse<FastifyReply>();
    const requestId = request?.id ? String(request.id) : undefined;

    if (requestId) {
      void response.header("x-request-id", requestId);
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
        request?.log?.error(
          { err: exception, requestId, status, path: request.url },
          "Server HTTP exception",
        );
      }
      const raw = exception.getResponse();
      const body = this.formatHttpException(status, raw, exception.message, requestId);
      void response.status(status).header("content-type", "application/problem+json").send(body);
      return;
    }

    request?.log?.error(
      { err: exception, requestId, status: HttpStatus.INTERNAL_SERVER_ERROR, path: request?.url },
      "Unhandled API error",
    );

    const body: ProblemBody = {
      type: "about:blank",
      title: "Error interno del servidor",
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      detail: "Ocurrió un error inesperado. Probá de nuevo en unos momentos.",
      ...(requestId ? { instance: requestId } : {}),
    };
    void response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .header("content-type", "application/problem+json")
      .send(body);
  }

  private formatHttpException(
    status: number,
    raw: string | object,
    fallback: string,
    instance?: string,
  ): ProblemBody {
    if (typeof raw === "string") {
      return { type: "about:blank", title: raw, status, ...(instance ? { instance } : {}) };
    }
    const record = raw as Record<string, unknown>;
    const title =
      typeof record.title === "string"
        ? record.title
        : typeof record.message === "string"
          ? record.message
          : fallback;
    const detail = typeof record.detail === "string" ? record.detail : undefined;
    const errors = this.extractErrors(record.errors);
    return {
      type: "about:blank",
      title,
      status,
      ...(detail ? { detail } : {}),
      ...(instance ? { instance } : {}),
      ...(errors ? { errors } : {}),
    };
  }

  private extractErrors(raw: unknown): Record<string, string[]> | undefined {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
    const entries = Object.entries(raw as Record<string, unknown>).filter(([, v]) =>
      Array.isArray(v),
    );
    if (entries.length === 0) return undefined;
    return Object.fromEntries(entries) as Record<string, string[]>;
  }
}
