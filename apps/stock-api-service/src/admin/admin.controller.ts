import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { AdminKeyGuard } from './admin-key.guard';
import {
  CrawlerLogQueryDto,
  DataHealthDto,
  PaginatedCrawlerLogDto,
  SummaryDto,
  TriggerCrawlerDto,
  TriggerCrawlerResultDto,
} from './dto/crawler-log.dto';

@ApiTags('管理後台')
@UseGuards(AdminKeyGuard)
@Controller('api/admin')
export class AdminController {
  constructor(private readonly service: AdminService) {}

  @Get('crawler-logs/summary')
  @ApiOperation({
    summary: 'Crawler 最新狀態摘要',
    description: '每個 crawler_name 各取最新一筆執行紀錄。',
  })
  @ApiResponse({ status: 200, type: [SummaryDto] })
  getCrawlerSummaries(): Promise<SummaryDto[]> {
    return this.service.getCrawlerSummaries();
  }

  @Get('crawler-logs')
  @ApiOperation({
    summary: 'Crawler 執行紀錄',
    description: '依執行時間倒序列出 crawler_logs，支援依 crawler 名稱、狀態、時間區間篩選與分頁。',
  })
  @ApiResponse({ status: 200, type: PaginatedCrawlerLogDto })
  getCrawlerLogs(@Query() query: CrawlerLogQueryDto): Promise<PaginatedCrawlerLogDto> {
    return this.service.getCrawlerLogs(query);
  }

  @Post('trigger-crawler')
  @ApiOperation({ summary: '手動觸發 Crawler', description: '透過 Redis 通知 crawler-service 立即執行指定 crawler，等待結果。' })
  @ApiResponse({ status: 200, type: TriggerCrawlerResultDto })
  triggerCrawler(@Body() dto: TriggerCrawlerDto): Promise<TriggerCrawlerResultDto> {
    return this.service.triggerCrawler(dto.crawlerName);
  }

  @Get('data-health')
  @ApiOperation({
    summary: '資料健康檢查',
    description: '檢查各資料表最新日期是否落後，並列出近 30 個交易日中 daily_quotes 缺漏的日期。',
  })
  @ApiResponse({ status: 200, type: DataHealthDto })
  getDataHealth(): Promise<DataHealthDto> {
    return this.service.getDataHealth();
  }
}
