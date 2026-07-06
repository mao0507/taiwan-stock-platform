import { Module } from '@nestjs/common';
import { ScoreController } from './score.controller';
import { ScoreService } from './score.service';
import { FundamentalsModule } from '@/fundamentals/fundamentals.module';

@Module({
  imports: [FundamentalsModule],
  controllers: [ScoreController],
  providers: [ScoreService],
})
export class ScoreModule {}
