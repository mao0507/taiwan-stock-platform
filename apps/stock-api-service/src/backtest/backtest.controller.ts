import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { BacktestService } from './backtest.service';
import { BacktestQueryDto, BacktestResponseDto } from './dto/backtest.dto';

@ApiTags('回測')
@Controller('api/backtest')
export class BacktestController {
  constructor(private readonly service: BacktestService) {}

  @Get()
  @ApiOperation({
    summary: '均線黃金/死亡交叉回測',
    description: '快線上穿慢線進場、下穿出場，次日開盤成交。回傳交易明細、勝率、總報酬率、最大回落。',
  })
  @ApiResponse({ status: 200, type: BacktestResponseDto })
  run(@Query() query: BacktestQueryDto) {
    return this.service.run(query);
  }
}
