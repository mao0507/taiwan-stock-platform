import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Length, IsOptional, MaxLength } from 'class-validator';

export class AddWatchlistDto {
  @ApiProperty({ example: '2330', description: '股票代號（4~6 碼）' })
  @IsString()
  @Length(4, 6, { message: '股票代號格式不正確' })
  stockId: string;

  @ApiPropertyOptional({ example: '長期持有', description: '備註（最多 200 字）' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
