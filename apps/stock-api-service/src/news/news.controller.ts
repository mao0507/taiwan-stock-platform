import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { NewsService } from './news.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';
import { NewsLatestQueryDto, MopsQueryDto } from './dto/news-query.dto';
import { NewsItemDto, PaginatedNewsResponseDto } from './dto/news-item.dto';

@ApiTags('新聞')
@Controller('api/news')
@UseInterceptors(HttpCacheInterceptor)
export class NewsController {
  constructor(private readonly service: NewsService) {}

  @Get('latest')
  @ApiOperation({ summary: '最新新聞列表', description: '依來源或分類篩選最新新聞，支援分頁。' })
  @ApiResponse({ status: 200, type: PaginatedNewsResponseDto })
  getLatest(@Query() query: NewsLatestQueryDto): Promise<PaginatedNewsResponseDto> {
    return this.service.getLatest(query);
  }

  @Get('mops')
  @ApiOperation({ summary: '重大訊息查詢', description: '查詢公開資訊觀測站重大訊息，支援日期範圍與股票代號篩選。' })
  @ApiResponse({ status: 200, type: PaginatedNewsResponseDto })
  getMops(@Query() query: MopsQueryDto): Promise<PaginatedNewsResponseDto> {
    return this.service.getMops(query);
  }
}
