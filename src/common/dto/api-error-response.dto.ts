export class ApiErrorResponseDto {
  /** @example 400 */
  statusCode: number;

  /** @example "Bad Request" */
  error: string;

  /** @example ["email"] */
  message: string[];
}
