import { IsString, Matches } from 'class-validator';

export class RefreshTokenDto {
  @IsString({ message: 'Refresh-токен должен быть строкой' })
  @Matches(/\S/, { message: 'Refresh-токен не должен быть пустым' })
  refresh_token: string;
}
