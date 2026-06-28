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
}
