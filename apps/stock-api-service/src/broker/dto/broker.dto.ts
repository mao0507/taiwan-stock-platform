import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsDateString, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class BrokerRankingQueryDto {
  @ApiProperty({ example: '2330', description: '股票代號' })
  @IsString()
  stockId!: string;

  @ApiPropertyOptional({ example: '2025-01-01', description: '查詢日期，預設該股最新資料日' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ example: 15, default: 15, description: '買超/賣超各取前 N 名' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 15;
}

export class BrokerLeaderboardQueryDto {
  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;
}

export class BrokerDetailQueryDto {
  @ApiProperty({ example: '2330', description: '股票代號' })
  @IsString()
  stockId!: string;

  @ApiProperty({ example: '8900法銀巴黎', description: '券商分點名稱' })
  @IsString()
  brokerName!: string;

  @ApiPropertyOptional({ example: '2025-01-01' })
  @IsOptional()
  @IsDateString()
  date?: string;
}

export class BrokerProfileQueryDto {
  @ApiProperty({ example: '9600富邦', description: '券商分點名稱' })
  @IsString()
  brokerName!: string;
}

export class BrokerStockItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 1200000 })
  buy: number;

  @ApiProperty({ example: 300000 })
  sell: number;

  @ApiProperty({ example: 900000 })
  net: number;
}

export class BrokerHistoryItemDto {
  @ApiProperty({ example: '2025-01-01' })
  date: string;

  @ApiProperty({ example: 5000000, description: '當日跨股淨額' })
  net: number;
}

export class BrokerProfileResponseDto {
  @ApiProperty({ example: '9600富邦' })
  brokerName: string;

  @ApiProperty({ example: '2025-01-01', nullable: true })
  date: string | null;

  @ApiProperty({ type: [BrokerStockItemDto], description: '最新日買超個股' })
  buys: BrokerStockItemDto[];

  @ApiProperty({ type: [BrokerStockItemDto], description: '最新日賣超個股' })
  sells: BrokerStockItemDto[];

  @ApiProperty({ type: [BrokerHistoryItemDto], description: '近 30 交易日跨股淨額' })
  history: BrokerHistoryItemDto[];
}

export class BrokerItemDto {
  @ApiProperty({ example: '元大-板橋' })
  brokerName: string;

  @ApiProperty({ example: 1200000, description: '買進股數' })
  buy: number;

  @ApiProperty({ example: 300000, description: '賣出股數' })
  sell: number;

  @ApiProperty({ example: 900000, description: '買賣超股數（buy - sell）' })
  net: number;
}

export class BrokerRankingResponseDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '2025-01-01', nullable: true })
  date: string | null;

  @ApiProperty({ type: [BrokerItemDto], description: '買超前 N 名（net 由大到小）' })
  topBuy: BrokerItemDto[];

  @ApiProperty({ type: [BrokerItemDto], description: '賣超前 N 名（net 由小到大）' })
  topSell: BrokerItemDto[];
}

export class BrokerLeaderItemDto {
  @ApiProperty({ example: '元大-台北' })
  brokerName: string;

  @ApiProperty({ example: 4000000, description: '買賣超股數' })
  net: number;
}

export class BrokerOverviewRowDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 120, description: '當日有進出的分點數' })
  brokerCount: number;

  @ApiProperty({ type: [BrokerLeaderItemDto], description: '最大買超分點（前 3）' })
  topBuy: BrokerLeaderItemDto[];

  @ApiProperty({ type: [BrokerLeaderItemDto], description: '最大賣超分點（前 3）' })
  topSell: BrokerLeaderItemDto[];
}

export class BrokerOverviewResponseDto {
  @ApiProperty({ example: '2025-01-01', nullable: true })
  date: string | null;

  @ApiProperty({ type: [BrokerOverviewRowDto] })
  rows: BrokerOverviewRowDto[];
}

export class BrokerLeaderboardItemDto {
  @ApiProperty({ example: '8900法銀巴黎' })
  brokerName: string;

  @ApiProperty({ example: 12000000, description: '跨所有追蹤股的買賣超合計' })
  net: number;

  @ApiProperty({ example: 5, description: '進出的股票檔數' })
  stockCount: number;
}

export class BrokerLeaderboardResponseDto {
  @ApiProperty({ example: '2025-01-01', nullable: true })
  date: string | null;

  @ApiProperty({ type: [BrokerLeaderboardItemDto], description: '主力買超榜' })
  topBuy: BrokerLeaderboardItemDto[];

  @ApiProperty({ type: [BrokerLeaderboardItemDto], description: '主力賣超榜' })
  topSell: BrokerLeaderboardItemDto[];
}

export class BrokerPriceLevelDto {
  @ApiProperty({ example: 950.0 })
  price: number;

  @ApiProperty({ example: 100000, description: '該價位買進股數' })
  buy: number;

  @ApiProperty({ example: 20000, description: '該價位賣出股數' })
  sell: number;
}

export class BrokerDetailResponseDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '8900法銀巴黎' })
  brokerName: string;

  @ApiProperty({ example: '2025-01-01', nullable: true })
  date: string | null;

  @ApiProperty({ type: [BrokerPriceLevelDto], description: '價位別明細（價格由低到高）' })
  levels: BrokerPriceLevelDto[];
}
