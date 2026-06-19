import { Controller, Get, Param, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { StocksService } from './stocks.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';
import { StockSearchQueryDto, StockSearchItemDto } from './dto/stock-search.dto';
import { QuoteQueryDto, QuoteItemDto } from './dto/quote.dto';
import { InstitutionalQueryDto, InstitutionalItemDto } from './dto/institutional.dto';
import { MarginQueryDto, MarginItemDto } from './dto/margin.dto';

@ApiTags('個股')
@Controller('api/stocks')
@UseInterceptors(HttpCacheInterceptor)
export class StocksController {
  constructor(private readonly stocksService: StocksService) {}

  @Get('search')
  @ApiOperation({ summary: '股票搜尋', description: '依代號前綴或名稱模糊搜尋' })
  @ApiResponse({ status: 200, type: [StockSearchItemDto] })
  search(@Query() query: StockSearchQueryDto) {
    return this.stocksService.search(query.q, query.market ?? 'ALL', query.limit ?? 10);
  }

  @Get(':id')
  @ApiParam({ name: 'id', example: '2330', description: '股票代號' })
  @ApiOperation({ summary: '個股基本資料' })
  @ApiResponse({ status: 200, description: '個股基本資料含最新報價' })
  @ApiResponse({ status: 404, description: '找不到股票' })
  findOne(@Param('id') id: string) {
    return this.stocksService.findOne(id);
  }

  @Get(':id/quote')
  @ApiParam({ name: 'id', example: '2330' })
  @ApiOperation({ summary: '個股 K 線資料', description: 'TradingView 相容格式，支援日/週/月' })
  @ApiResponse({ status: 200, type: [QuoteItemDto] })
  getQuote(@Param('id') id: string, @Query() query: QuoteQueryDto) {
    return this.stocksService.getQuote(id, query);
  }

  @Get(':id/institutional')
  @ApiParam({ name: 'id', example: '2330' })
  @ApiOperation({ summary: '個股三大法人', description: '近 N 日三大法人買賣超' })
  @ApiResponse({ status: 200, type: [InstitutionalItemDto] })
  getInstitutional(@Param('id') id: string, @Query() query: InstitutionalQueryDto) {
    return this.stocksService.getInstitutional(id, query.days ?? 20);
  }

  @Get(':id/margin')
  @ApiParam({ name: 'id', example: '2330' })
  @ApiOperation({ summary: '個股融資融券', description: '近 N 日融資融券餘額與增減' })
  @ApiResponse({ status: 200, type: [MarginItemDto] })
  getMargin(@Param('id') id: string, @Query() query: MarginQueryDto) {
    return this.stocksService.getMargin(id, query.days ?? 20);
  }

  @Get(':id/news')
  @ApiParam({ name: 'id', example: '2330' })
  @ApiOperation({ summary: '個股相關新聞' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'source', required: false, enum: ['mops', 'cnyes', 'yahoo', 'moneydj', 'twse'] })
  @ApiQuery({ name: 'category', required: false, enum: ['major_announcement', 'market_news', 'analyst', 'official'] })
  @ApiResponse({ status: 200, description: '分頁新聞列表' })
  getNews(
    @Param('id') id: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
    @Query('source') source?: string,
    @Query('category') category?: string,
  ) {
    return this.stocksService.getNews(id, +page, Math.min(+limit, 50), source, category);
  }
}
