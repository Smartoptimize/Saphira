import { randomUUID } from "crypto";
import type { Request, Response, NextFunction } from "express";
import { Sentry } from "../lib/sentry";

export class HttpError extends Error {
  status: number;
  expose: boolean;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.expose = status < 500;
    this.details = details;
  }
}

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const id = (req.headers["x-request-id"] as string) || randomUUID();
  (req as unknown as { requestId: string }).requestId = id;
  res.setHeader("X-Request-Id", id);
  next();
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: "Not found" });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void {
  const requestId = (req as unknown as { requestId?: string }).requestId;
  const userId = req.user?.id;

  let status = 500;
  let message = "Internal server error";
  let details: unknown;

  if (err instanceof HttpError) {
    status = err.status;
    message = err.expose ? err.message : "Internal server error";
    details = err.expose ? err.details : undefined;
  } else if (err instanceof Error) {
    console.error(
      `[error] requestId=${requestId} userId=${userId ?? "-"} path=${req.method} ${req.path}`,
      err.stack || err.message,
    );
  } else {
    try {
      console.error(`[error] requestId=${requestId} userId=${userId ?? "-"} path=${req.method} ${req.path}`, err);
    } catch {
      console.error(`[error] requestId=${requestId} userId=${userId ?? "-"} path=${req.method} ${req.path} (unprintable error)`);
    }
  }

  if (status >= 500) {
    try {
      Sentry.withScope((scope) => {
        scope.setTag("request_id", requestId || "unknown");
        if (userId) scope.setUser({ id: userId });
        scope.setExtra("path", `${req.method} ${req.path}`);
        Sentry.captureException(err);
      });
    } catch {}
  }

  if (res.headersSent) {
    return;
  }

  res.status(status).json({
    error: message,
    ...(details !== undefined ? { details } : {}),
    requestId,
  });
}

export function asyncHandler<T extends (req: Request, res: Response, next: NextFunction) => Promise<unknown>>(fn: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
