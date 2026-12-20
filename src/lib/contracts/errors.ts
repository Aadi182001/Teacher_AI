export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "AI_NOT_CONFIGURED"
  | "AI_TIMEOUT"
  | "AI_PROVIDER_ERROR"
  | "AI_OUTPUT_INVALID"
  | "RATE_LIMIT"
  | "EXPORT_ERROR"
  | "NOT_FOUND"
  | "UNKNOWN_ERROR";

export interface ApiErrorPayload {
  error: {
    code: AppErrorCode;
    message: string;
    details?: string[];
    hint?: string;
  };
}

export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly status: number;
  public readonly details?: string[];
  public readonly hint?: string;

  constructor(options: {
    code: AppErrorCode;
    message: string;
    status?: number;
    details?: string[];
    hint?: string;
  }) {
    super(options.message);
    this.name = "AppError";
    this.code = options.code;
    this.status = options.status ?? 400;
    this.details = options.details;
    this.hint = options.hint;
  }

  toResponsePayload(): ApiErrorPayload {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.details && this.details.length > 0 ? { details: this.details } : {}),
        ...(this.hint ? { hint: this.hint } : {}),
      },
    };
  }
}
