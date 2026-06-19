import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateWatchlistDto {
  @ApiPropertyOptional({ example: '更新的備註', description: '傳入 null 可清除備註' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;
}
