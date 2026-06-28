import { ApiProperty } from '@nestjs/swagger';

export class MarketOverviewResponseDto {
  @ApiProperty({ example: '2025-01-01', description: '交易日期' })
  date: string;

  @ApiProperty({ example: 21845.32, description: '加權指數收盤' })
  taiexClose: number;

  @ApiProperty({ example: 125.30, description: '漲跌點數' })
  taiexChange: number;

  @ApiProperty({ example: 0.58, description: '漲跌幅（%）' })
  taiexChangePct: number;

  @ApiProperty({ example: 384200000000, description: '總成交值（元）' })
  totalValue: number;

  @ApiProperty({ example: 45000000, description: '總成交量（股）' })
  totalVolume: number;

  @ApiProperty({ example: 583, description: '上漲家數' })
  upCount: number;

  @ApiProperty({ example: 312, description: '下跌家數' })
  downCount: number;

  @ApiProperty({ example: 85, description: '平盤家數' })
  flatCount: number;

  @ApiProperty({ example: 18, description: '漲停家數' })
  limitUpCount: number;

  @ApiProperty({ example: 3, description: '跌停家數' })
  limitDownCount: number;

  @ApiProperty({ example: 46339.68, nullable: true, description: '開盤指數' })
  taiexOpen: number | null;

  @ApiProperty({ example: 46785.45, nullable: true, description: '最高指數' })
  taiexHigh: number | null;

  @ApiProperty({ example: 46048.70, nullable: true, description: '最低指數' })
  taiexLow: number | null;

  @ApiProperty({ example: 46043.60, nullable: true, description: '昨收指數' })
  taiexPrevClose: number | null;
}
