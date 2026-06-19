import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsIn, IsNumber, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class HighRatioQueryDto {
  @ApiPropertyOptional({ example: 30, default: 30, description: '券資比下限（%）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  threshold?: number = 30;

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

export class HighRatioItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 'TWSE' })
  market: string;

  @ApiProperty({ example: 250000, description: '融資餘額（張）' })
  marginBalance: number;

  @ApiProperty({ example: 85000, description: '融券餘額（張）' })
  shortBalance: number;

  @ApiProperty({ example: 34.0, description: '券資比（%）' })
  ratio: number;

  @ApiProperty({ example: 950.0 })
  latestClose: number;
}
