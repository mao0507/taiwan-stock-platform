import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class MarginQueryDto {
  @ApiProperty({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  days?: number = 20;
}

export class MarginItemDto {
  @ApiProperty({ example: '2025-01-01' })
  date: string;

  @ApiProperty({ example: 250000 })
  marginBalance: number;

  @ApiProperty({ example: 5000 })
  marginChange: number;

  @ApiProperty({ example: 30000 })
  shortBalance: number;

  @ApiProperty({ example: -2000 })
  shortChange: number;

  @ApiProperty({ example: 12.0, description: '券資比（%）' })
  ratio: number | null;
}
