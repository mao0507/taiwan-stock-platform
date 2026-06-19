import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { InstitutionalService } from './institutional.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';
import { InstitutionalRankingQueryDto, InstitutionalRankingItemDto } from './dto/ranking.dto';
import { ContinuousQueryDto, ContinuousItemDto } from './dto/continuous.dto';

@ApiTags('法人')
@Controller('api/institutional')
@UseInterceptors(HttpCacheInterceptor)
export class InstitutionalController {
  constructor(private readonly service: InstitutionalService) {}

  @Get('ranking')
  @ApiOperation({ summary: '法人買賣超排行', description: '指定日期的三大法人買賣超排行，預設最新交易日。' })
  @ApiResponse({ status: 200, type: [InstitutionalRankingItemDto] })
  getRanking(@Query() query: InstitutionalRankingQueryDto) {
    return this.service.getRanking(
      query.date, query.market ?? 'ALL',
      query.type ?? 'total', query.order ?? 'buy',
      query.limit ?? 20,
    );
  }

  @Get('continuous')
  @ApiOperation({ summary: '連買/連賣篩選', description: '篩選連續 N 日同向買超或賣超的股票。' })
  @ApiResponse({ status: 200, type: [ContinuousItemDto] })
  getContinuous(@Query() query: ContinuousQueryDto) {
    return this.service.getContinuous(
      query.days ?? 3, query.direction ?? 'buy',
      query.type ?? 'total', query.market ?? 'ALL',
    );
  }
}
