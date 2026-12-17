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

export const USER_VALIDATION_MESSAGES = {
  LOGIN_STRING: 'Логин должен быть строкой',
  LOGIN_NOT_EMPTY: 'Логин не должен быть пустым',
  LOGIN_MAX_LENGTH: `Логин не должен быть длиннее ${USER_LIMITS.LOGIN_MAX_LENGTH} символов`,
  EMAIL_INVALID: 'Некорректный email',
  EMAIL_MAX_LENGTH: `Email не должен быть длиннее ${USER_LIMITS.EMAIL_MAX_LENGTH} символов`,
  PASSWORD_STRING: 'Пароль должен быть строкой',
  PASSWORD_NOT_EMPTY: 'Пароль не должен быть пустым',
  PASSWORD_MIN_LENGTH: `Пароль должен содержать не менее ${USER_LIMITS.PASSWORD_MIN_LENGTH} символов`,
  PASSWORD_MAX_LENGTH: `Пароль не должен быть длиннее ${USER_LIMITS.PASSWORD_MAX_LENGTH} символов`,
  AGE_INT: 'Возраст должен быть целым числом',
  AGE_MIN: `Возраст не может быть меньше ${USER_LIMITS.AGE_MIN}`,
  AGE_MAX: `Возраст не может быть больше ${USER_LIMITS.AGE_MAX}`,
  DESCRIPTION_STRING: 'Описание должно быть строкой',
  DESCRIPTION_MAX_LENGTH: `Описание не должно быть длиннее ${USER_LIMITS.DESCRIPTION_MAX_LENGTH} символов`,
} as const;
