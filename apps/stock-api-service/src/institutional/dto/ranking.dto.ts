import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsIn, IsDateString, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class InstitutionalRankingQueryDto {
  @ApiPropertyOptional({ example: '2025-01-01', description: '查詢日期，預設最新交易日' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ enum: ['TWSE', 'TPEX', 'ALL'], default: 'ALL' })
  @IsOptional()
  @IsIn(['TWSE', 'TPEX', 'ALL'])
  market?: string = 'ALL';

  @ApiPropertyOptional({ enum: ['foreign', 'trust', 'dealer', 'total'], default: 'total' })
  @IsOptional()
  @IsIn(['foreign', 'trust', 'dealer', 'total'])
  type?: string = 'total';

  @ApiPropertyOptional({ enum: ['buy', 'sell'], default: 'buy', description: '買超或賣超排行' })
  @IsOptional()
  @IsIn(['buy', 'sell'])
  order?: string = 'buy';

  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class InstitutionalRankingItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 'TWSE' })
  market: string;

  @ApiProperty({ example: 42300000000, description: '買超金額（元）' })
  buyAmount: number;

  @ApiProperty({ example: 8100000000, description: '賣超金額（元）' })
  sellAmount: number;

  @ApiProperty({ example: 34200000000, description: '淨買超（元），負數為淨賣超' })
  netAmount: number;
}
