import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsNumber, IsIn, IsString, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class ScreenerRequestDto {
  @ApiPropertyOptional({ example: 100, description: '股價下限（元）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  priceMin?: number;

  @ApiPropertyOptional({ example: 1000, description: '股價上限（元）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  priceMax?: number;

  @ApiPropertyOptional({ example: -5, description: '漲跌幅下限（%）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-100)
  @Max(100)
  changeMin?: number;

  @ApiPropertyOptional({ example: 10, description: '漲跌幅上限（%）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-100)
  @Max(100)
  changeMax?: number;

  @ApiPropertyOptional({ example: 1000, description: '最小成交量（張）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  volumeMin?: number;

  @ApiPropertyOptional({ example: 1000000000, description: '外資淨買超下限（元）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  foreignNetMin?: number;

  @ApiPropertyOptional({ example: 500000000, description: '投信淨買超下限（元）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  trustNetMin?: number;

  @ApiPropertyOptional({ example: 1000, description: '融資增加下限（張）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  marginChangeMin?: number;

  @ApiPropertyOptional({ enum: ['TWSE', 'TPEX', 'ALL'], default: 'ALL' })
  @IsOptional()
  @IsIn(['TWSE', 'TPEX', 'ALL'])
  market?: string = 'ALL';

  @ApiPropertyOptional({ example: '半導體', description: '產業別' })
  @IsOptional()
  @IsString()
  sector?: string;
}

export class ScreenerResultItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 'TWSE' })
  market: string;

  @ApiProperty({ example: '半導體' })
  sector: string | null;

  @ApiProperty({ example: 950.0 })
  close: number;

  @ApiProperty({ example: 2.35 })
  changePct: number | null;

  @ApiProperty({ example: 45213 })
  volume: number;

  @ApiProperty({ example: 34200000000, description: '外資淨買超（元）' })
  foreignNet: number | null;

  @ApiProperty({ example: 5000, description: '融資增減（張）' })
  marginChange: number | null;
}

export class ScreenerResponseDto {
  @ApiProperty({ example: 47 })
  total: number;

  @ApiProperty({ type: [ScreenerResultItemDto] })
  items: ScreenerResultItemDto[];
}
