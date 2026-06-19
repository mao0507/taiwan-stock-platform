import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WatchlistController } from './watchlist.controller';
import { WatchlistService } from './watchlist.service';
import { AuthCoreModule } from '@/auth/auth-core.module';
import { WatchlistEntity } from '@/common/database/entities/watchlist.entity';

@Module({
  imports: [
    AuthCoreModule,
    TypeOrmModule.forFeature([WatchlistEntity]),
  ],
  controllers: [WatchlistController],
  providers: [WatchlistService],
})
export class WatchlistModule {}
