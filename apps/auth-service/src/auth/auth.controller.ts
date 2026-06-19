import {
  Controller, Post, Body, HttpCode, HttpStatus,
  UseGuards, Request,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { RequestUser } from './interfaces/jwt-payload.interface';

@ApiTags('認證')
@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: '使用者註冊' })
  @ApiResponse({ status: 201, type: AuthResponseDto })
  @ApiResponse({ status: 409, description: 'Email 已被註冊' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '使用者登入' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: '帳號或密碼不正確' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '刷新 Access Token', description: '使用 Refresh Token 取得新 token pair（Rotation 機制）。' })
  @ApiResponse({ status: 200, description: '新的 access_token 與 refresh_token' })
  @ApiResponse({ status: 401, description: 'Refresh Token 無效或已過期' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refresh_token);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: '登出', description: 'Revoke Refresh Token，需帶 Bearer token。' })
  @ApiResponse({ status: 204, description: '登出成功' })
  async logout(
    @Request() req: { user: RequestUser },
    @Body() dto: RefreshTokenDto,
  ) {
    await this.authService.logout(req.user.userId, dto.refresh_token);
  }
}
