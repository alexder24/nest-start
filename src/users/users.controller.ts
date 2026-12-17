import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { ApiErrorResponseDto } from '../common/dto/api-error-response.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { GetUsersQueryDto } from './dto/get-users-query.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import {
  UserProfileResponseDto,
  UsersListResponseDto,
} from './dto/user-response.dto.js';
import { UsersService, type UserProfile } from './users.service.js';

@Controller('users')
@ApiTags('users')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(AuthGuard)
  @Get('me')
  @ApiOperation({ summary: 'Получить свой профиль' })
  @ApiOkResponse({ type: UserProfileResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  getMe(@CurrentUser() user: AuthenticatedUser): Promise<UserProfile> {
    return this.usersService.getProfile(user.id);
  }

  @UseGuards(AuthGuard)
  @Get()
  @ApiOperation({ summary: 'Получить список пользователей' })
  @ApiOkResponse({ type: UsersListResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  findAll(@Query() query: GetUsersQueryDto): Promise<UsersListResponseDto> {
    return this.usersService.findAll(query);
  }

  @UseGuards(AuthGuard)
  @Patch('me')
  @ApiOperation({ summary: 'Обновить свой профиль' })
  @ApiOkResponse({ type: UserProfileResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserProfile> {
    return this.usersService.updateProfile(user.id, dto);
  }

  @UseGuards(AuthGuard)
  @Patch('me/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Сменить пароль' })
  @ApiNoContentResponse({ description: 'Пароль обновлён' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    return this.usersService.changePassword(user.id, dto);
  }

  @UseGuards(AuthGuard)
  @Delete('me')
  @ApiOperation({ summary: 'Мягкое удаление своего профиля' })
  @ApiNoContentResponse({ description: 'Профиль удалён' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteMe(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.usersService.deleteProfile(user.id);
  }
}
