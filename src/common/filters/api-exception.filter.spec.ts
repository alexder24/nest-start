import {
  type ArgumentsHost,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { vi } from 'vitest';
import { COMMON_MESSAGES, PG_ERROR_CODES } from '../common.constants.js';
import { ApiExceptionFilter } from './api-exception.filter.js';

function createHttpHost() {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('ApiExceptionFilter', () => {
  let filter: ApiExceptionFilter;

  beforeEach(() => {
    filter = new ApiExceptionFilter();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('preserves validation error array from HttpException', () => {
    const { host, status, json } = createHttpHost();
    filter.catch(new BadRequestException(['email must be an email']), host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      error: 'Bad Request',
      message: ['email must be an email'],
    });
  });

  it('filters out non-string items from message array and falls back when empty', () => {
    const first = createHttpHost();
    filter.catch(new BadRequestException({ message: [123, 'ok'] }), first.host);

    expect(first.status).toHaveBeenCalledWith(400);
    expect(first.json).toHaveBeenCalledWith({
      statusCode: 400,
      error: 'Bad Request',
      message: ['ok'],
    });

    const second = createHttpHost();
    filter.catch(
      new BadRequestException({ message: [123, null] }),
      second.host,
    );

    expect(second.status).toHaveBeenCalledWith(400);
    expect(second.json).toHaveBeenCalledWith({
      statusCode: 400,
      error: 'Bad Request',
      message: ['Bad Request Exception'],
    });
  });

  it('extracts string message from HttpException object body', () => {
    const { host, status, json } = createHttpHost();
    filter.catch(
      new BadRequestException({ message: 'Custom object message' }),
      host,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      error: 'Bad Request',
      message: ['Custom object message'],
    });
  });

  it('maps PostgreSQL 23505 QueryFailedError to 409 Conflict', () => {
    const { host, status, json } = createHttpHost();
    const driverError = Object.assign(new Error('duplicate key'), {
      code: PG_ERROR_CODES.UNIQUE_VIOLATION,
    });
    const error = new QueryFailedError('INSERT INTO users ...', [], driverError);

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({
      statusCode: 409,
      error: 'Conflict',
      message: [COMMON_MESSAGES.DUPLICATE_LOGIN_OR_EMAIL],
    });
  });

  it('handles QueryFailedError without object driverError, logs it, and returns 500', () => {
    const logSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const { host, status, json } = createHttpHost();
    const error = new QueryFailedError('SELECT 1', [], new Error('db failure'));
    Object.assign(error, { driverError: null });

    filter.catch(error, host);

    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      statusCode: 500,
      error: 'Internal Server Error',
      message: ['Internal Server Error'],
    });
  });
});
