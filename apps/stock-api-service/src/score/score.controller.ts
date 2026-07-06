import { Controller, Get, Param, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';
import { ScoreService } from './score.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';

@ApiTags('財務體質評分')
@Controller('api/stocks')
@UseInterceptors(HttpCacheInterceptor)
export class ScoreController {
  constructor(private readonly service: ScoreService) {}

  @Get(':id/score')
  @ApiParam({ name: 'id', example: '2330' })
  @ApiOperation({ summary: '規則式財務體質評分', description: '綜合成長性/獲利性/股利/估值/大股東集中度，回傳 0-100 分與等級' })
  getScore(@Param('id') id: string) {
    return this.service.getScore(id);
  }
}
