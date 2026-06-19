import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UserProfileResponseDto {
  @ApiProperty({ example: 'uuid-v4' })
  id: string;

  @ApiProperty({ example: 'user@example.com' })
  email: string;

  @ApiProperty({ example: '王小明' })
  nickname: string;

  @ApiPropertyOptional({ example: 'https://lh3.googleusercontent.com/...' })
  avatarUrl: string | null;

  @ApiProperty({ enum: ['local', 'google', 'both'] })
  authProvider: string;

  @ApiProperty({ example: '2025-01-01T00:00:00.000Z' })
  createdAt: string;
}
