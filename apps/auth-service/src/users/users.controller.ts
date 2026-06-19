import {
  Controller, Get, Patch, Delete,
  Body, Request, UseGuards,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserProfileResponseDto } from './dto/user-profile.dto';
import { RequestUser } from '@/auth/interfaces/jwt-payload.interface';

@ApiTags('使用者')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: '取得個人資料' })
  @ApiResponse({ status: 200, type: UserProfileResponseDto })
  @ApiResponse({ status: 401, description: '未登入' })
  getProfile(@Request() req: { user: RequestUser }) {
    return this.usersService.getProfile(req.user.userId);
  }

  @Patch('me')
  @ApiOperation({ summary: '更新個人資料', description: '更新暱稱或密碼，所有欄位皆為 optional。' })
  @ApiResponse({ status: 200, type: UserProfileResponseDto })
  @ApiResponse({ status: 400, description: '請提供目前的密碼' })
  @ApiResponse({ status: 401, description: '目前密碼不正確' })
  updateProfile(
    @Request() req: { user: RequestUser },
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.updateProfile(req.user.userId, dto);
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: '刪除帳號', description: '軟刪除，同時 revoke 所有 Refresh Token。' })
  @ApiResponse({ status: 204, description: '帳號刪除成功' })
  async deleteAccount(@Request() req: { user: RequestUser }) {
    await this.usersService.deleteAccount(req.user.userId);
  }
}
