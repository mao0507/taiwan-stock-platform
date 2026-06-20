import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { CrawlerLogEntity } from '@/common/database/entities/crawler-log.entity';

@Module({
  imports: [TypeOrmModule.forFeature([CrawlerLogEntity])],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
