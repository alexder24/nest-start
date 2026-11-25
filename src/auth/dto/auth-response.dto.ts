export class TokenPairResponseDto {
  access_token: string;
  refresh_token: string;
}

export class RegisterResponseDto extends TokenPairResponseDto {
  id: number;
  login: string;
  email: string;
  age: number;
  bio: string;
}

export class LogoutResponseDto {
  /** @example "Успешный выход" */
  message: string;
}
