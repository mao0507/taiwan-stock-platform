import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength, MaxLength } from 'class-validator';
import { IsStrongPassword } from '@/common/validators/is-strong-password.validator';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: '新暱稱' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  nickname?: string;

  @ApiPropertyOptional({ example: 'OldPassword123' })
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @ApiPropertyOptional({ example: 'NewPassword456' })
  @IsOptional()
  @IsString()
  @IsStrongPassword()
  newPassword?: string;
}
