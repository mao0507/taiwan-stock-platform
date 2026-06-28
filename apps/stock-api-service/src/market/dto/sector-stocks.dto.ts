import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class SectorStocksQueryDto {
  @ApiProperty({ example: '光電類指數', description: '類股指數名稱' })
  @IsString()
  sector!: string;
}

export class SectorStockItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 950.0, nullable: true })
  close: number | null;

  @ApiProperty({ example: 1.85, nullable: true })
  changePct: number | null;

  @ApiProperty({ example: 12000000000, nullable: true, description: '成交值' })
  value: number | null;
}

export class SectorStocksResponseDto {
  @ApiProperty({ example: '光電類指數' })
  sector: string;

  @ApiProperty({ example: '2025-01-01', nullable: true })
  date: string | null;

  @ApiProperty({ type: [SectorStockItemDto] })
  stocks: SectorStockItemDto[];
}
