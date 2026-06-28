import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { CalendarService } from './calendar.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';

@ApiTags('行事曆')
@Controller('api/calendar')
@UseInterceptors(HttpCacheInterceptor)
export class CalendarController {
  constructor(private readonly service: CalendarService) {}

  @Get('ex-dividend')
  @ApiOperation({ summary: '除權息行事曆', description: '依日期範圍查除權息標的。' })
  getExDividend(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.getExDividend(from, to);
  }
}
