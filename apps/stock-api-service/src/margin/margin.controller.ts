import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { MarginService } from './margin.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';
import { MarginRankingQueryDto, MarginRankingItemDto } from './dto/ranking.dto';
import { HighRatioQueryDto, HighRatioItemDto } from './dto/high-ratio.dto';

@ApiTags('融資融券')
@Controller('api/margin')
@UseInterceptors(HttpCacheInterceptor)
export class MarginController {
  constructor(private readonly service: MarginService) {}

  @Get('ranking')
  @ApiOperation({ summary: '融資增減排行', description: '依融資增加或減少數量排行。' })
  @ApiResponse({ status: 200, type: [MarginRankingItemDto] })
  getRanking(@Query() query: MarginRankingQueryDto) {
    return this.service.getRanking(
      query.date, query.order ?? 'increase',
      query.market ?? 'ALL', query.limit ?? 20,
    );
  }

  @Get('high-ratio')
  @ApiOperation({ summary: '高券資比篩選', description: '篩選券資比超過閾值的股票，預設 30%。' })
  @ApiResponse({ status: 200, type: [HighRatioItemDto] })
  getHighRatio(@Query() query: HighRatioQueryDto) {
    return this.service.getHighRatio(
      query.threshold ?? 30,
      query.market ?? 'ALL',
      query.limit ?? 20,
    );
  }
}
