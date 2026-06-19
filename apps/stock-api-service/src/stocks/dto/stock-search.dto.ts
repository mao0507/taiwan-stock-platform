import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsIn, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class StockSearchQueryDto {
  @ApiPropertyOptional({ example: '台積', description: '股票代號或名稱（至少 1 字）' })
  @IsString()
  q: string;

  @ApiPropertyOptional({ enum: ['TWSE', 'TPEX', 'ALL'], default: 'ALL' })
  @IsOptional()
  @IsIn(['TWSE', 'TPEX', 'ALL'])
  market?: string = 'ALL';

  @ApiPropertyOptional({ example: 10, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number = 10;
}

export class StockSearchItemDto {
  @ApiProperty({ example: '2330' })
  id: string;

  @ApiProperty({ example: 'Taiwan Semiconductor' })
  name: string;

  @ApiProperty({ example: 'TWSE' })
  market: string;

  @ApiPropertyOptional({ example: '半導體' })
  sector: string | null;
}
