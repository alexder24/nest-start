import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { USER_LIMITS } from '../users.constants.js';

export class ChangePasswordDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(USER_LIMITS.PASSWORD_MAX_LENGTH)
  currentPassword: string;

  @IsString()
  @Matches(/\S/)
  @MinLength(USER_LIMITS.PASSWORD_MIN_LENGTH)
  @MaxLength(USER_LIMITS.PASSWORD_MAX_LENGTH)
  newPassword: string;
}
