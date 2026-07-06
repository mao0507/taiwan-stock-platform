import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { AuthModule } from '@/auth/auth.module';
import { GoogleOAuthModule } from '@/auth/google/google-oauth.module';
import { UsersModule } from '@/users/users.module';
import { WatchlistModule } from '@/watchlist/watchlist.module';
import { AlertsModule } from '@/alerts/alerts.module';
import { HealthController } from '@/common/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
    DatabaseModule,
    AuthModule,
    GoogleOAuthModule,
    UsersModule,
    WatchlistModule,
    AlertsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
