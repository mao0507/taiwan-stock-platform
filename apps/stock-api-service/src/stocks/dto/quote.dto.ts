import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsDateString, IsIn, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class QuoteQueryDto {
  @ApiPropertyOptional({ enum: ['daily', 'weekly', 'monthly'], default: 'daily' })
  @IsOptional()
  @IsIn(['daily', 'weekly', 'monthly'])
  interval?: 'daily' | 'weekly' | 'monthly' = 'daily';

  @ApiPropertyOptional({ example: '2025-01-01' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2025-12-31' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ default: 60, description: 'daily 最多 500' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number = 60;
}

export class QuoteItemDto {
  @ApiProperty({ example: '2025-01-01' })
  date: string;

  @ApiProperty({ example: 932.0 })
  open: number;

  @ApiProperty({ example: 955.0 })
  high: number;

  @ApiProperty({ example: 928.0 })
  low: number;

  @ApiProperty({ example: 950.0 })
  close: number;

  @ApiProperty({ example: 45213 })
  volume: number;

  @ApiPropertyOptional({ example: 2.35 })
  changePct: number | null;
}
