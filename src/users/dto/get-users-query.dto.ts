import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { trimTransform } from '../../common/utils/string-transforms.js';
import { USERS_PAGINATION } from '../users.constants.js';

export class GetUsersQueryDto {
  @ApiPropertyOptional({
    type: Number,
    default: USERS_PAGINATION.DEFAULT_PAGE,
    minimum: USERS_PAGINATION.MIN_PAGE,
    maximum: USERS_PAGINATION.MAX_PAGE,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Параметр page должен быть целым числом' })
  @Min(USERS_PAGINATION.MIN_PAGE, {
    message: `Параметр page не может быть меньше ${USERS_PAGINATION.MIN_PAGE}`,
  })
  @Max(USERS_PAGINATION.MAX_PAGE, {
    message: `Параметр page не может быть больше ${USERS_PAGINATION.MAX_PAGE}`,
  })
  page: number = USERS_PAGINATION.DEFAULT_PAGE;

  @ApiPropertyOptional({
    type: Number,
    default: USERS_PAGINATION.DEFAULT_LIMIT,
    minimum: USERS_PAGINATION.MIN_LIMIT,
    maximum: USERS_PAGINATION.MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Параметр limit должен быть целым числом' })
  @Min(USERS_PAGINATION.MIN_LIMIT, {
    message: `Параметр limit не может быть меньше ${USERS_PAGINATION.MIN_LIMIT}`,
  })
  @Max(USERS_PAGINATION.MAX_LIMIT, {
    message: `Параметр limit не может быть больше ${USERS_PAGINATION.MAX_LIMIT}`,
  })
  limit: number = USERS_PAGINATION.DEFAULT_LIMIT;

  @Transform(trimTransform)
  @IsOptional()
  @IsString({ message: 'Параметр search должен быть строкой' })
  @MaxLength(USERS_PAGINATION.SEARCH_MAX_LENGTH, {
    message: `Параметр search не должен быть длиннее ${USERS_PAGINATION.SEARCH_MAX_LENGTH} символов`,
  })
  search?: string;
}
