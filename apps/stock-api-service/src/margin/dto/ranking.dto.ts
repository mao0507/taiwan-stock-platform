import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsIn, IsDateString, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class MarginRankingQueryDto {
  @ApiPropertyOptional({ example: '2025-01-01', description: '查詢日期，預設最新交易日' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ enum: ['increase', 'decrease'], default: 'increase', description: '融資增加或減少排行' })
  @IsOptional()
  @IsIn(['increase', 'decrease'])
  order?: string = 'increase';

  @ApiPropertyOptional({ enum: ['TWSE', 'TPEX', 'ALL'], default: 'ALL' })
  @IsOptional()
  @IsIn(['TWSE', 'TPEX', 'ALL'])
  market?: string = 'ALL';

  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class MarginRankingItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 'TWSE' })
  market: string;

  @ApiProperty({ example: 250000, description: '融資餘額（張）' })
  marginBalance: number;

  @ApiProperty({ example: 5000, description: '融資增減（張），負數為減少' })
  marginChange: number;

  @ApiProperty({ example: 2.04, description: '融資增減率（%）' })
  marginChangeRate: number;

  @ApiProperty({ example: 950.0 })
  latestClose: number;
}
