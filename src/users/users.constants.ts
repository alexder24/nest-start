export const USER_LIMITS = {
  LOGIN_MAX_LENGTH: 64,
  EMAIL_MAX_LENGTH: 255,
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_MAX_LENGTH: 128,
  AGE_MIN: 0,
  AGE_MAX: 130,
  DESCRIPTION_MAX_LENGTH: 1000,
} as const;

export const USERS_PAGINATION = {
  DEFAULT_PAGE: 1,
  MIN_PAGE: 1,
  MAX_PAGE: 10000,
  DEFAULT_LIMIT: 10,
  MIN_LIMIT: 1,
  MAX_LIMIT: 100,
  SEARCH_MAX_LENGTH: 100,
} as const;

export const USER_MESSAGES = {
  NOT_FOUND: 'Пользователь не найден',
  EMPTY_UPDATE: 'Передайте хотя бы одно поле для обновления',
} as const;
