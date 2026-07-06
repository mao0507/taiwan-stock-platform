import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { BrokerService } from './broker.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';
import {
  BrokerRankingQueryDto,
  BrokerRankingResponseDto,
  BrokerOverviewResponseDto,
  BrokerLeaderboardQueryDto,
  BrokerLeaderboardResponseDto,
  BrokerDetailQueryDto,
  BrokerDetailResponseDto,
  BrokerProfileQueryDto,
  BrokerProfileResponseDto,
  BrokerStreakQueryDto,
  BrokerStreakResponseDto,
  BrokerConcentrationQueryDto,
  BrokerConcentrationResponseDto,
} from './dto/broker.dto';

@ApiTags('券商分點')
@Controller('api/broker')
@UseInterceptors(HttpCacheInterceptor)
export class BrokerController {
  constructor(private readonly service: BrokerService) {}

  @Get('ranking')
  @ApiOperation({
    summary: '個股分點買賣超',
    description: '指定股票最新交易日的券商分點買超/賣超排行。',
  })
  @ApiResponse({ status: 200, type: BrokerRankingResponseDto })
  getRanking(@Query() query: BrokerRankingQueryDto): Promise<BrokerRankingResponseDto> {
    return this.service.getRanking(query.stockId, query.date, query.limit ?? 15);
  }

  @Get('overview')
  @ApiOperation({
    summary: '分點總覽',
    description: '所有追蹤股最新交易日的最大買超/賣超分點（各前 3）。',
  })
  @ApiResponse({ status: 200, type: BrokerOverviewResponseDto })
  getOverview(): Promise<BrokerOverviewResponseDto> {
    return this.service.getOverview();
  }

  @Get('leaderboard')
  @ApiOperation({
    summary: '主力分點榜',
    description: '同一分點跨所有追蹤股的買賣超合計排行，看當日主力券商。',
  })
  @ApiResponse({ status: 200, type: BrokerLeaderboardResponseDto })
  getLeaderboard(
    @Query() query: BrokerLeaderboardQueryDto,
  ): Promise<BrokerLeaderboardResponseDto> {
    return this.service.getLeaderboard(query.limit ?? 20);
  }

  @Get('profile')
  @ApiOperation({
    summary: '分點檔案',
    description: '單一券商分點：最新日各股進出 + 近 30 交易日跨股淨額。',
  })
  @ApiResponse({ status: 200, type: BrokerProfileResponseDto })
  getProfile(@Query() query: BrokerProfileQueryDto): Promise<BrokerProfileResponseDto> {
    return this.service.getByBroker(query.brokerName);
  }

  @Get('detail')
  @ApiOperation({
    summary: '分點價位別明細',
    description: '指定股票、指定分點在最新交易日各成交價位的買賣股數。',
  })
  @ApiResponse({ status: 200, type: BrokerDetailResponseDto })
  getDetail(@Query() query: BrokerDetailQueryDto): Promise<BrokerDetailResponseDto> {
    return this.service.getDetail(query.stockId, query.brokerName, query.date);
  }

  @Get('streak')
  @ApiOperation({
    summary: '分點連續買賣超天數',
    description: '指定股票、指定分點目前連續買超或賣超的天數。',
  })
  @ApiResponse({ status: 200, type: BrokerStreakResponseDto })
  getStreak(@Query() query: BrokerStreakQueryDto): Promise<BrokerStreakResponseDto> {
    return this.service.getStreak(query.stockId, query.brokerName);
  }

  @Get('concentration')
  @ApiOperation({
    summary: '分點集中度',
    description: '指定股票前 N 大分點買賣量佔全部分點買賣量的比例。',
  })
  @ApiResponse({ status: 200, type: BrokerConcentrationResponseDto })
  getConcentration(@Query() query: BrokerConcentrationQueryDto): Promise<BrokerConcentrationResponseDto> {
    return this.service.getConcentration(query.stockId, query.date, query.topN ?? 5);
  }
}
