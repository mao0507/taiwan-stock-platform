import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsIn, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class ContinuousQueryDto {
  @ApiPropertyOptional({ example: 3, default: 3, description: '連買/連賣天數（至少 2 天）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(20)
  days?: number = 3;

  @ApiPropertyOptional({ enum: ['buy', 'sell'], default: 'buy' })
  @IsOptional()
  @IsIn(['buy', 'sell'])
  direction?: string = 'buy';

  @ApiPropertyOptional({ enum: ['foreign', 'trust', 'dealer', 'total'], default: 'total' })
  @IsOptional()
  @IsIn(['foreign', 'trust', 'dealer', 'total'])
  type?: string = 'total';

  @ApiPropertyOptional({ enum: ['TWSE', 'TPEX', 'ALL'], default: 'ALL' })
  @IsOptional()
  @IsIn(['TWSE', 'TPEX', 'ALL'])
  market?: string = 'ALL';
}

export class ContinuousItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 5, description: '連買/連賣實際天數' })
  continuousDays: number;

  @ApiProperty({ example: 37900000000, description: '期間累計淨買超（元）' })
  totalNet: number;

  @ApiProperty({ example: 950.0, description: '最新收盤價' })
  latestClose: number;
}
