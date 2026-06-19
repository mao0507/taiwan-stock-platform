import {
  Injectable, NotFoundException,
  UnauthorizedException, BadRequestException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { UserEntity, AuthProvider } from '@/common/database/entities/user.entity';
import { TokenService } from '@/auth/token/token.service';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(UserEntity)
    private userRepo: Repository<UserEntity>,
    private tokenService: TokenService,
  ) {}

  async getProfile(userId: string) {
    const user = await this.userRepo.findOne({
      where: { id: userId, isActive: true },
    });
    if (!user) throw new NotFoundException('使用者不存在');

    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      authProvider: user.authProvider,
      createdAt: user.createdAt.toISOString(),
    };
  }

  async updateProfile(userId: string, dto: UpdateUserDto) {
    const user = await this.userRepo.findOne({
      where: { id: userId, isActive: true },
    });
    if (!user) throw new NotFoundException('使用者不存在');

    if (dto.nickname) {
      user.nickname = dto.nickname;
    }

    if (dto.newPassword) {
      if (!dto.currentPassword) {
        throw new BadRequestException('請提供目前的密碼');
      }

      if (user.authProvider === AuthProvider.GOOGLE && !user.passwordHash) {
        user.passwordHash = await bcrypt.hash(dto.newPassword, 10);
        user.authProvider = AuthProvider.BOTH;
      } else {
        if (!user.passwordHash) {
          throw new BadRequestException('帳號設定異常，請聯絡客服');
        }
        const isValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
        if (!isValid) {
          throw new UnauthorizedException('目前密碼不正確');
        }
        user.passwordHash = await bcrypt.hash(dto.newPassword, 10);
      }
    }

    await this.userRepo.save(user);
    this.logger.log(`User profile updated: ${user.email}`);

    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      authProvider: user.authProvider,
      createdAt: user.createdAt.toISOString(),
    };
  }

  async deleteAccount(userId: string) {
    const user = await this.userRepo.findOne({
      where: { id: userId, isActive: true },
    });
    if (!user) throw new NotFoundException('使用者不存在');

    user.isActive = false;
    await this.userRepo.save(user);
    await this.tokenService.revokeAllUserTokens(userId);

    this.logger.log(`User account deleted: ${user.email}`);
  }
}
