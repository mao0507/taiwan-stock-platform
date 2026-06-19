import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsIn, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class MarketHistoryQueryDto {
  @ApiPropertyOptional({ example: '2025-01-01', description: '起始日期' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2025-12-31', description: '結束日期' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ enum: ['daily', 'weekly', 'monthly'], default: 'daily' })
  @IsOptional()
  @IsIn(['daily', 'weekly', 'monthly'])
  interval?: 'daily' | 'weekly' | 'monthly' = 'daily';

  @ApiPropertyOptional({ example: 60, description: '回傳筆數（daily 最多 365）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  limit?: number = 60;
}

export class MarketHistoryItemDto {
  @ApiProperty({ example: '2025-01-01' })
  date: string;

  @ApiProperty({ example: 21845.32 })
  close: number;

  @ApiProperty({ example: 125.30 })
  change: number;

  @ApiProperty({ example: 0.58 })
  changePct: number;

  @ApiProperty({ example: 384200000000 })
  totalValue: number;
}
