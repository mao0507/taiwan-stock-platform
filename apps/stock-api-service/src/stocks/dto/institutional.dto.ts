import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class InstitutionalQueryDto {
  @ApiProperty({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  days?: number = 20;
}

export class InstitutionalItemDto {
  @ApiProperty({ example: '2025-01-01' })
  date: string;

  @ApiProperty({ example: 42300000000 })
  foreignNet: number;

  @ApiProperty({ example: 8100000000 })
  trustNet: number;

  @ApiProperty({ example: -12500000000 })
  dealerNet: number;

  @ApiProperty({ example: 37900000000 })
  totalNet: number;
}
