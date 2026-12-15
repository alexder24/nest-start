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
import { USER_LIMITS } from '../../users/users.constants.js';

export class RegisterDto {
  @Transform(trimTransform)
  @IsString()
  @Matches(/\S/)
  @MaxLength(USER_LIMITS.LOGIN_MAX_LENGTH)
  login: string;

  @Transform(normalizeEmailTransform)
  @IsEmail()
  @MaxLength(USER_LIMITS.EMAIL_MAX_LENGTH)
  email: string;

  @IsString()
  @Matches(/\S/)
  @MinLength(USER_LIMITS.PASSWORD_MIN_LENGTH)
  @MaxLength(USER_LIMITS.PASSWORD_MAX_LENGTH)
  password: string;

  @IsInt()
  @Min(USER_LIMITS.AGE_MIN)
  @Max(USER_LIMITS.AGE_MAX)
  age: number;

  @Transform(trimTransform)
  @IsString()
  @MaxLength(USER_LIMITS.DESCRIPTION_MAX_LENGTH)
  description: string;
}
