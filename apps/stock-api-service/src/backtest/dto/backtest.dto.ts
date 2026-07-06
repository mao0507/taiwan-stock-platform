import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsDateString, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class BacktestQueryDto {
  @ApiProperty({ example: '2330', description: '股票代號' })
  @IsString()
  stockId!: string;

  @ApiPropertyOptional({ example: '2023-01-01' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2025-12-31' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ example: 5, default: 5, description: '快線均線天數' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(60)
  fastPeriod?: number = 5;

  @ApiPropertyOptional({ example: 20, default: 20, description: '慢線均線天數' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(3)
  @Max(240)
  slowPeriod?: number = 20;

  @ApiPropertyOptional({ example: 1000000, default: 1000000, description: '起始資金，用於換算最終資金金額' })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  initialCapital?: number = 1_000_000;
}

export class BacktestTradeDto {
  @ApiProperty({ example: '2024-03-04' })
  entryDate: string;

  @ApiProperty({ example: 605.0 })
  entryPrice: number;

  @ApiProperty({ example: '2024-05-10' })
  exitDate: string;

  @ApiProperty({ example: 720.0 })
  exitPrice: number;

  @ApiProperty({ example: 19.01 })
  returnPct: number;
}

export class BacktestResponseDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '2023-01-01', nullable: true })
  from: string | null;

  @ApiProperty({ example: '2025-12-31', nullable: true })
  to: string | null;

  @ApiProperty({ example: 5 })
  fastPeriod: number;

  @ApiProperty({ example: 20 })
  slowPeriod: number;

  @ApiProperty({ type: [BacktestTradeDto] })
  trades: BacktestTradeDto[];

  @ApiProperty({ example: 8 })
  tradeCount: number;

  @ApiProperty({ example: 62.5, description: '獲利交易數 / 總交易數 * 100' })
  winRate: number;

  @ApiProperty({ example: 34.8, description: '交易報酬複利連乘後總報酬率(%)' })
  totalReturnPct: number;

  @ApiProperty({ example: -12.4, description: '權益曲線最大回落(%)，恆 <= 0' })
  maxDrawdownPct: number;

  @ApiProperty({ example: 1348000, description: '起始資金依總報酬率換算後的最終資金' })
  finalCapital: number;
}
