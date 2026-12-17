export const TOKEN_TYPES = {
  ACCESS: 'access',
  REFRESH: 'refresh',
} as const;

export const JWT_SIGN_ALGORITHM = 'HS256' as const;

export const AUTH_MESSAGES = {
  INVALID_CREDENTIALS: 'Неверный логин или пароль',
  INVALID_OR_REVOKED_REFRESH_TOKEN: 'Токен отозван или недействителен',
  TOKEN_NOT_PROVIDED: 'Токен не предоставлен',
  INVALID_TOKEN_TYPE: 'Неверный тип токена',
  INVALID_OR_EXPIRED_TOKEN: 'Недействительный или истёкший токен',
  INVALID_OR_EXPIRED_REFRESH_TOKEN:
    'Недействительный или истёкший refresh-токен',
  INVALID_CURRENT_PASSWORD: 'Неверный текущий пароль',
  SAME_NEW_PASSWORD: 'Новый пароль должен отличаться от текущего',
  LOGOUT_SUCCESS: 'Успешный выход',
} as const;
