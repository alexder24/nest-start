export class UserProfileResponseDto {
  id: number;
  login: string;
  email: string;
  age: number;
  bio: string;
}

export class PaginationMetaDto {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class UsersListResponseDto {
  items: UserProfileResponseDto[];
  meta: PaginationMetaDto;
}
