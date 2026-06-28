import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsDateString, IsEnum, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class CrawlerLogQueryDto {
  @ApiPropertyOptional({ description: 'crawler 名稱，未指定則查全部' })
  @IsOptional()
  @IsString()
  crawlerName?: string;

  @ApiPropertyOptional({ enum: ['success', 'failed', 'partial'] })
  @IsOptional()
  @IsEnum(['success', 'failed', 'partial'])
  status?: 'success' | 'failed' | 'partial';

  @ApiPropertyOptional({ description: 'ISO datetime，查詢起始時間（含）' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: 'ISO datetime，查詢結束時間（含）' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;
}

export class PaginatedCrawlerLogDto {
  @ApiProperty({ type: () => [CrawlerLogDto] })
  items: CrawlerLogDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  pageSize: number;
}

export class CrawlerLogDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  crawlerName: string;

  @ApiProperty()
  runAt: Date;

  @ApiProperty({ enum: ['success', 'failed', 'partial'] })
  status: 'success' | 'failed' | 'partial';

  @ApiProperty({ nullable: true })
  recordsCount: number | null;

  @ApiProperty({ nullable: true })
  errorMessage: string | null;

  @ApiProperty({ nullable: true })
  durationMs: number | null;
}

export class SummaryDto {
  @ApiProperty()
  crawlerName: string;

  @ApiProperty()
  lastRunAt: Date;

  @ApiProperty({ enum: ['success', 'failed', 'partial'] })
  lastStatus: 'success' | 'failed' | 'partial';

  @ApiProperty({ nullable: true })
  lastRecords: number | null;
}

export class TriggerCrawlerDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  crawlerName: string;
}

export class TriggerCrawlerResultDto {
  @ApiProperty()
  count: number;
}

export class TableHealthDto {
  @ApiProperty()
  tableName: string;

  @ApiProperty()
  label: string;

  @ApiProperty({ nullable: true })
  latestDate: string | null;

  @ApiProperty()
  expectedDate: string;

  @ApiProperty()
  isHealthy: boolean;

  @ApiProperty()
  missingDays: number;
}

export class MissingByTableDto {
  @ApiProperty({ type: [String] })
  daily_quotes: string[];

  @ApiProperty({ type: [String] })
  institutional_trading: string[];

  @ApiProperty({ type: [String] })
  margin_trading: string[];

  @ApiProperty({ type: [String] })
  sector_performance: string[];
}

export class CountAnomalyDto {
  @ApiProperty()
  tableName: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  date: string;

  @ApiProperty()
  count: number;

  @ApiProperty()
  expectedCount: number;
}

export class DataHealthDto {
  @ApiProperty({ type: () => [TableHealthDto] })
  tables: TableHealthDto[];

  @ApiProperty({ type: () => MissingByTableDto })
  missingByTable: MissingByTableDto;

  @ApiProperty({ type: () => [CountAnomalyDto] })
  countAnomalies: CountAnomalyDto[];
}
