import { Controller, Get, Param, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { FundamentalsService } from './fundamentals.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';

@ApiTags('基本面')
@Controller('api/stocks')
@UseInterceptors(HttpCacheInterceptor)
export class FundamentalsController {
  constructor(private readonly service: FundamentalsService) {}

  @Get(':id/ensure')
  @ApiOperation({ summary: '確保歷史資料', description: '歷史稀疏時即時補抓 FinMind 多年歷史，前端載入前呼叫。' })
  async ensure(@Param('id') id: string) {
    await this.service.ensureHistory(id);
    return { ok: true };
  }

  @Get(':id/revenue')
  @ApiOperation({ summary: '月營收' })
  getRevenue(@Param('id') id: string, @Query('limit') limit?: string) {
    return this.service.getRevenue(id, Math.min(Number(limit) || 36, 60));
  }

  @Get(':id/financials')
  @ApiOperation({ summary: '財報（EPS/獲利率）' })
  getFinancials(@Param('id') id: string, @Query('limit') limit?: string) {
    return this.service.getFinancials(id, Math.min(Number(limit) || 12, 20));
  }

  @Get(':id/metrics')
  @ApiOperation({ summary: '進階財務指標', description: '費用率/業外/ROE/ROA/杜邦/週轉天數/合約負債比 + 年度現金股利發放率。' })
  getMetrics(@Param('id') id: string) {
    return this.service.getMetrics(id);
  }

  @Get(':id/dividends')
  @ApiOperation({ summary: '歷年股利' })
  getDividends(@Param('id') id: string) {
    return this.service.getDividends(id);
  }

  @Get(':id/valuation')
  @ApiOperation({ summary: '估值（PE/PB/殖利率 + 河流圖）' })
  getValuation(@Param('id') id: string) {
    return this.service.getValuation(id);
  }

  @Get(':id/etf-holdings')
  @ApiOperation({ summary: 'ETF 成分股與權重', description: 'ETF 才有；非 ETF 回 isEtf=false。' })
  getEtfHoldings(@Param('id') id: string) {
    return this.service.getEtfHoldings(id);
  }

  @Get(':id/holders')
  @ApiOperation({ summary: '大戶持股趨勢' })
  getHolders(@Param('id') id: string, @Query('limit') limit?: string) {
    return this.service.getHolders(id, Math.min(Number(limit) || 26, 52));
  }
}
