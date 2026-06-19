import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { TokenService } from './token/token.service';
import { TokenCleanupService } from './token/token-cleanup.service';
import { RefreshTokenEntity } from '@/common/database/entities/refresh-token.entity';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: config.get<string>('JWT_ACCESS_EXPIRES_IN', '15m'),
        },
      }),
    }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([RefreshTokenEntity]),
  ],
  providers: [JwtStrategy, JwtAuthGuard, TokenService, TokenCleanupService],
  exports: [JwtAuthGuard, TokenService, JwtModule],
})
export class AuthCoreModule {}
