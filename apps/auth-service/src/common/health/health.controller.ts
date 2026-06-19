import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('系統')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: '健康檢查' })
  check() {
    return { status: 'ok', timestamp: new Date().toISOString(), service: 'auth-service' };
  }
}
