import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NewsController } from './news.controller';
import { NewsService } from './news.service';
import { NewsEntity } from '@/common/database/entities/news.entity';
import { NewsStockRelationEntity } from '@/common/database/entities/news-stock-relation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([NewsEntity, NewsStockRelationEntity])],
  controllers: [NewsController],
  providers: [NewsService],
})
export class NewsModule {}
