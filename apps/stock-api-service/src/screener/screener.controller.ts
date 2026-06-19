import { Controller, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ScreenerService } from './screener.service';
import { ScreenerRequestDto, ScreenerResponseDto } from './dto/screener.dto';

@ApiTags('選股')
@Controller('api/screener')
export class ScreenerController {
  constructor(private readonly service: ScreenerService) {}

  @Post()
  @ApiOperation({
    summary: '多條件選股篩選',
    description: '所有條件皆為 optional，可自由組合。回傳最多 200 筆，依成交值排序。',
  })
  @ApiResponse({ status: 200, type: ScreenerResponseDto })
  screen(@Body() dto: ScreenerRequestDto) {
    return this.service.screen(dto);
  }
}
