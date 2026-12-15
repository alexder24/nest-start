import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength } from 'class-validator';
import { trimTransform } from '../../common/utils/string-transforms.js';
import { USER_LIMITS } from '../../users/users.constants.js';

export class LoginDto {
  @Transform(trimTransform)
  @IsString()
  @Matches(/\S/)
  @MaxLength(USER_LIMITS.LOGIN_MAX_LENGTH)
  login: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(USER_LIMITS.PASSWORD_MAX_LENGTH)
  password: string;
}
