import { STATUS_CODES } from 'node:http';
import {
  Catch,
  ConflictException,
  HttpException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { COMMON_MESSAGES, PG_ERROR_CODES } from '../common.constants.js';

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const error = this.toHttpException(exception);
    const statusCode = error.getStatus();
    const message = this.extractMessages(error);

    response.status(statusCode).json({
      statusCode,
      error: STATUS_CODES[statusCode] ?? 'Error',
      message,
    });
  }

  private extractMessages(error: HttpException): string[] {
    const body = error.getResponse();

    if (typeof body === 'string') {
      return [body];
    }

    if (typeof body === 'object' && body !== null && 'message' in body) {
      if (isUnknownArray(body.message)) {
        const messages = body.message.filter(isString);
        if (messages.length > 0) {
          return messages;
        }
      } else if (typeof body.message === 'string') {
        return [body.message];
      }
    }

    return [error.message];
  }

  private toHttpException(exception: unknown): HttpException {
    if (exception instanceof HttpException) {
      return exception;
    }

    if (exception instanceof QueryFailedError) {
      const driverError: unknown = exception.driverError;

      if (
        typeof driverError === 'object' &&
        driverError !== null &&
        'code' in driverError &&
        driverError.code === PG_ERROR_CODES.UNIQUE_VIOLATION
      ) {
        return new ConflictException(COMMON_MESSAGES.DUPLICATE_LOGIN_OR_EMAIL);
      }
    }

    if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
    } else {
      this.logger.error(`Unexpected non-Error exception: ${String(exception)}`);
    }

    return new InternalServerErrorException();
  }
}
