export type ApiErrorKind =
  | "network" // server unreachable
  | "timeout" // request took longer than allowed
  | "http" // server answered with an error status
  | "invalid_response" // server answered, but not in the expected shape
  | "cancelled";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly detail?: string;
  readonly issues?: string[];

  constructor(
    kind: ApiErrorKind,
    message: string,
    extra: { status?: number; detail?: string; issues?: string[] } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = extra.status;
    this.detail = extra.detail;
    this.issues = extra.issues;
  }
}
