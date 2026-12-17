import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  normalizeEmailTransform,
  trimTransform,
} from '../../common/utils/string-transforms.js';
import {
  USER_LIMITS,
  USER_VALIDATION_MESSAGES,
} from '../../users/users.constants.js';

export class RegisterDto {
  @Transform(trimTransform)
  @IsString({ message: USER_VALIDATION_MESSAGES.LOGIN_STRING })
  @Matches(/\S/, { message: USER_VALIDATION_MESSAGES.LOGIN_NOT_EMPTY })
  @MaxLength(USER_LIMITS.LOGIN_MAX_LENGTH, {
    message: USER_VALIDATION_MESSAGES.LOGIN_MAX_LENGTH,
  })
  login: string;

  @Transform(normalizeEmailTransform)
  @IsEmail({}, { message: USER_VALIDATION_MESSAGES.EMAIL_INVALID })
  @MaxLength(USER_LIMITS.EMAIL_MAX_LENGTH, {
    message: USER_VALIDATION_MESSAGES.EMAIL_MAX_LENGTH,
  })
  email: string;

  @IsString({ message: USER_VALIDATION_MESSAGES.PASSWORD_STRING })
  @Matches(/\S/, { message: USER_VALIDATION_MESSAGES.PASSWORD_NOT_EMPTY })
  @MinLength(USER_LIMITS.PASSWORD_MIN_LENGTH, {
    message: USER_VALIDATION_MESSAGES.PASSWORD_MIN_LENGTH,
  })
  @MaxLength(USER_LIMITS.PASSWORD_MAX_LENGTH, {
    message: USER_VALIDATION_MESSAGES.PASSWORD_MAX_LENGTH,
  })
  password: string;

  @IsInt({ message: USER_VALIDATION_MESSAGES.AGE_INT })
  @Min(USER_LIMITS.AGE_MIN, { message: USER_VALIDATION_MESSAGES.AGE_MIN })
  @Max(USER_LIMITS.AGE_MAX, { message: USER_VALIDATION_MESSAGES.AGE_MAX })
  age: number;

  @Transform(trimTransform)
  @IsString({ message: USER_VALIDATION_MESSAGES.DESCRIPTION_STRING })
  @MaxLength(USER_LIMITS.DESCRIPTION_MAX_LENGTH, {
    message: USER_VALIDATION_MESSAGES.DESCRIPTION_MAX_LENGTH,
  })
  description: string;
}
