import { ApiProperty } from '@nestjs/swagger';

export class HeatmapItemDto {
  @ApiProperty({ example: '半導體', description: '類股名稱' })
  sectorName: string;

  @ApiProperty({ example: 2.35, description: '漲跌幅（%）' })
  changePct: number;

  @ApiProperty({ example: 38420000000, description: '成交值（元）' })
  value: number;

  @ApiProperty({ example: 12450000, description: '成交量（股）' })
  volume: number;
}

export class HeatmapResponseDto {
  @ApiProperty({ example: '2025-01-01' })
  date: string;

  @ApiProperty({ type: [HeatmapItemDto] })
  sectors: HeatmapItemDto[];
}
