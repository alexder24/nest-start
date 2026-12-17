import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { USER_LIMITS } from '../users.constants.js';

export class ChangePasswordDto {
  @IsString({ message: 'Текущий пароль должен быть строкой' })
  @Matches(/\S/, { message: 'Текущий пароль не должен быть пустым' })
  @MaxLength(USER_LIMITS.PASSWORD_MAX_LENGTH, {
    message: `Текущий пароль не должен быть длиннее ${USER_LIMITS.PASSWORD_MAX_LENGTH} символов`,
  })
  currentPassword: string;

  @IsString({ message: 'Новый пароль должен быть строкой' })
  @Matches(/\S/, { message: 'Новый пароль не должен быть пустым' })
  @MinLength(USER_LIMITS.PASSWORD_MIN_LENGTH, {
    message: `Новый пароль должен содержать не менее ${USER_LIMITS.PASSWORD_MIN_LENGTH} символов`,
  })
  @MaxLength(USER_LIMITS.PASSWORD_MAX_LENGTH, {
    message: `Новый пароль не должен быть длиннее ${USER_LIMITS.PASSWORD_MAX_LENGTH} символов`,
  })
  newPassword: string;
}
