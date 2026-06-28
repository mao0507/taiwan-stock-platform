import { Controller, Get, Query, UseInterceptors, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { MarketService } from './market.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';
import { MarketOverviewResponseDto } from './dto/market-overview-response.dto';
import { HeatmapResponseDto } from './dto/heatmap-response.dto';
import { MarketHistoryQueryDto, MarketHistoryItemDto } from './dto/market-history.dto';
import { SectorStocksQueryDto, SectorStocksResponseDto } from './dto/sector-stocks.dto';

@ApiTags('大盤')
@Controller('api/market')
@UseInterceptors(HttpCacheInterceptor)
export class MarketController {
  constructor(private readonly marketService: MarketService) {}

  @Get('overview')
  @ApiOperation({ summary: '大盤總覽', description: '最新加權指數、漲跌家數、成交值。每日 14:35 更新。' })
  @ApiResponse({ status: 200, type: MarketOverviewResponseDto })
  async getOverview() {
    const data = await this.marketService.getOverview();
    if (!data) throw new NotFoundException('目前無大盤資料');
    return data;
  }

  @Get('heatmap')
  @ApiOperation({ summary: '類股熱力圖', description: '各類股漲跌幅與成交值，供前端熱力圖使用。' })
  @ApiResponse({ status: 200, type: HeatmapResponseDto })
  async getHeatmap() {
    return this.marketService.getHeatmap();
  }

  @Get('sector-stocks')
  @ApiOperation({ summary: '類股成份股', description: '指定類股的成份股清單與當日漲跌幅，供熱力圖下鑽。' })
  @ApiResponse({ status: 200, type: SectorStocksResponseDto })
  async getSectorStocks(@Query() query: SectorStocksQueryDto) {
    return this.marketService.getSectorStocks(query.sector);
  }

  @Get('history')
  @ApiOperation({ summary: '大盤歷史走勢', description: '加權指數歷史資料，支援日/週/月聚合。' })
  @ApiResponse({ status: 200, type: [MarketHistoryItemDto] })
  async getHistory(@Query() query: MarketHistoryQueryDto) {
    return this.marketService.getHistory(query);
  }
}
