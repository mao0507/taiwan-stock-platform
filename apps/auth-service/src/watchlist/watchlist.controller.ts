import {
  Controller, Get, Post, Delete, Patch,
  Body, Param, Request, UseGuards,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { WatchlistService } from './watchlist.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { AddWatchlistDto } from './dto/add-watchlist.dto';
import { UpdateWatchlistDto } from './dto/update-watchlist.dto';
import { WatchlistItemDto } from './dto/watchlist-item.dto';
import { RequestUser } from '@/auth/interfaces/jwt-payload.interface';

@ApiTags('自選股')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('api/watchlist')
export class WatchlistController {
  constructor(private readonly watchlistService: WatchlistService) {}

  @Get()
  @ApiOperation({ summary: '取得自選股清單' })
  @ApiResponse({ status: 200, type: [WatchlistItemDto] })
  getWatchlist(@Request() req: { user: RequestUser }) {
    return this.watchlistService.getWatchlist(req.user.userId);
  }

  @Post()
  @ApiOperation({ summary: '新增自選股' })
  @ApiResponse({ status: 201, type: WatchlistItemDto })
  @ApiResponse({ status: 409, description: '股票已在清單中' })
  addToWatchlist(
    @Request() req: { user: RequestUser },
    @Body() dto: AddWatchlistDto,
  ) {
    return this.watchlistService.addToWatchlist(req.user.userId, dto);
  }

  @Delete(':stockId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'stockId', example: '2330' })
  @ApiOperation({ summary: '移除自選股' })
  @ApiResponse({ status: 204, description: '移除成功' })
  @ApiResponse({ status: 404, description: '股票不在清單中' })
  async removeFromWatchlist(
    @Request() req: { user: RequestUser },
    @Param('stockId') stockId: string,
  ) {
    await this.watchlistService.removeFromWatchlist(req.user.userId, stockId);
  }

  @Patch(':stockId')
  @ApiParam({ name: 'stockId', example: '2330' })
  @ApiOperation({ summary: '更新自選股備註', description: '傳入 note: null 可清除備註。' })
  @ApiResponse({ status: 200, type: WatchlistItemDto })
  @ApiResponse({ status: 404, description: '股票不在清單中' })
  updateNote(
    @Request() req: { user: RequestUser },
    @Param('stockId') stockId: string,
    @Body() dto: UpdateWatchlistDto,
  ) {
    return this.watchlistService.updateNote(req.user.userId, stockId, dto);
  }
}
