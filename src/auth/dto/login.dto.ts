import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength } from 'class-validator';
import { trimTransform } from '../../common/utils/string-transforms.js';
import {
  USER_LIMITS,
  USER_VALIDATION_MESSAGES,
} from '../../users/users.constants.js';

export class LoginDto {
  @Transform(trimTransform)
  @IsString({ message: USER_VALIDATION_MESSAGES.LOGIN_STRING })
  @Matches(/\S/, { message: USER_VALIDATION_MESSAGES.LOGIN_NOT_EMPTY })
  @MaxLength(USER_LIMITS.LOGIN_MAX_LENGTH, {
    message: USER_VALIDATION_MESSAGES.LOGIN_MAX_LENGTH,
  })
  login: string;

  @IsString({ message: USER_VALIDATION_MESSAGES.PASSWORD_STRING })
  @Matches(/\S/, { message: USER_VALIDATION_MESSAGES.PASSWORD_NOT_EMPTY })
  @MaxLength(USER_LIMITS.PASSWORD_MAX_LENGTH, {
    message: USER_VALIDATION_MESSAGES.PASSWORD_MAX_LENGTH,
  })
  password: string;
}
