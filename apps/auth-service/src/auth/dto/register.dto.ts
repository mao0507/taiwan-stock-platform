import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength, MaxLength, IsOptional } from 'class-validator';
import { IsStrongPassword } from '@/common/validators/is-strong-password.validator';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail({}, { message: '請輸入有效的電子郵件' })
  email: string;

  @ApiProperty({ example: 'Abc12345', required: false })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @IsStrongPassword()
  password?: string;

  @ApiProperty({ example: '王小明' })
  @IsString()
  @MinLength(2, { message: '暱稱至少 2 個字元' })
  @MaxLength(20, { message: '暱稱最多 20 個字元' })
  nickname: string;
}
