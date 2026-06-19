import {
  Injectable, ConflictException,
  UnauthorizedException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { UserEntity, AuthProvider } from '@/common/database/entities/user.entity';
import { TokenService } from './token/token.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(UserEntity)
    private userRepo: Repository<UserEntity>,
    private tokenService: TokenService,
  ) {}

  private toUserDto(user: UserEntity) {
    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      authProvider: user.authProvider,
    };
  }

  private async issueTokens(userId: string, email: string) {
    const accessToken = this.tokenService.generateAccessToken(userId, email);
    const refreshToken = await this.tokenService.generateRefreshToken(userId);
    return { accessToken, refreshToken };
  }

  async register(dto: RegisterDto) {
    const existing = await this.userRepo.findOne({ where: { email: dto.email } });
    if (existing) throw new ConflictException('此 Email 已被註冊');

    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : null;

    const user = await this.userRepo.save({
      email: dto.email,
      passwordHash,
      nickname: dto.nickname,
      authProvider: AuthProvider.LOCAL,
      isActive: true,
    });

    const { accessToken, refreshToken } = await this.issueTokens(user.id, user.email);

    this.logger.log(`User registered: ${user.email}`);
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: this.toUserDto(user),
    };
  }

  async login(dto: LoginDto) {
    const user = await this.userRepo.findOne({
      where: { email: dto.email, isActive: true },
    });

    const GENERIC_ERROR = '帳號或密碼不正確';

    if (!user) throw new UnauthorizedException(GENERIC_ERROR);

    if (!user.passwordHash) {
      throw new UnauthorizedException('此帳號使用 Google 登入，請點擊「使用 Google 登入」');
    }

    const isValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isValid) throw new UnauthorizedException(GENERIC_ERROR);

    const { accessToken, refreshToken } = await this.issueTokens(user.id, user.email);

    this.logger.log(`User logged in: ${user.email}`);
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: this.toUserDto(user),
    };
  }

  async refresh(rawRefreshToken: string) {
    const { accessToken, refreshToken } = await this.tokenService.rotateTokens(rawRefreshToken);
    return { access_token: accessToken, refresh_token: refreshToken };
  }

  async logout(userId: string, rawRefreshToken: string) {
    await this.tokenService.revokeToken(rawRefreshToken);
    this.logger.log(`User logged out: ${userId}`);
  }
}
