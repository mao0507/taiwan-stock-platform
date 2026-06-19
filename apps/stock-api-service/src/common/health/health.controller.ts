import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('系統')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: '健康檢查', description: 'Docker healthcheck 使用' })
  check(): { status: string; timestamp: string } {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }
}
