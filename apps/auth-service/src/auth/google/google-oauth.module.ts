import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GoogleOAuthController } from './google-oauth.controller';
import { GoogleOAuthService } from './google-oauth.service';
import { GoogleStrategy } from '../strategies/google.strategy';
import { GoogleAuthGuard } from '../guards/google-auth.guard';
import { AuthCoreModule } from '../auth-core.module';
import { UserEntity } from '@/common/database/entities/user.entity';

@Module({
  imports: [
    AuthCoreModule,
    TypeOrmModule.forFeature([UserEntity]),
  ],
  controllers: [GoogleOAuthController],
  providers: [GoogleOAuthService, GoogleStrategy, GoogleAuthGuard],
})
export class GoogleOAuthModule {}
