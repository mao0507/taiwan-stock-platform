import {
  Controller, Get, Post, Delete, Patch,
  Body, Param, Request, UseGuards,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { AlertsService } from './alerts.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { CreateAlertDto } from './dto/create-alert.dto';
import { AlertItemDto } from './dto/alert-item.dto';
import { RequestUser } from '@/auth/interfaces/jwt-payload.interface';

@ApiTags('價格警示')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('api/alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get()
  @ApiOperation({ summary: '取得我的警示清單' })
  @ApiResponse({ status: 200, type: [AlertItemDto] })
  getAlerts(@Request() req: { user: RequestUser }) {
    return this.alertsService.getAlerts(req.user.userId);
  }

  @Post()
  @ApiOperation({ summary: '新增價格/成交量警示' })
  @ApiResponse({ status: 201, type: AlertItemDto })
  createAlert(
    @Request() req: { user: RequestUser },
    @Body() dto: CreateAlertDto,
  ) {
    return this.alertsService.createAlert(req.user.userId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'id', example: 'uuid-v4' })
  @ApiOperation({ summary: '刪除警示' })
  @ApiResponse({ status: 204, description: '刪除成功' })
  @ApiResponse({ status: 404, description: '警示不存在' })
  async deleteAlert(
    @Request() req: { user: RequestUser },
    @Param('id') id: string,
  ) {
    await this.alertsService.deleteAlert(req.user.userId, id);
  }

  @Patch(':id/reset')
  @ApiParam({ name: 'id', example: 'uuid-v4' })
  @ApiOperation({ summary: '重置警示（解除已觸發狀態，重新啟用）' })
  @ApiResponse({ status: 200, type: AlertItemDto })
  @ApiResponse({ status: 404, description: '警示不存在' })
  resetAlert(
    @Request() req: { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.alertsService.resetAlert(req.user.userId, id);
  }
}
