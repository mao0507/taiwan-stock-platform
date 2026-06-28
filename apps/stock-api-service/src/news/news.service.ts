import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NewsEntity, NewsSource } from '@/common/database/entities/news.entity';
import { NewsStockRelationEntity } from '@/common/database/entities/news-stock-relation.entity';
import { NewsLatestQueryDto, MopsQueryDto } from './dto/news-query.dto';
import { NewsItemDto, PaginatedNewsResponseDto } from './dto/news-item.dto';

@Injectable()
export class NewsService {
  constructor(
    @InjectRepository(NewsEntity)
    private readonly newsRepo: Repository<NewsEntity>,
    @InjectRepository(NewsStockRelationEntity)
    private readonly relationRepo: Repository<NewsStockRelationEntity>,
  ) {}

  async getLatest(query: NewsLatestQueryDto): Promise<PaginatedNewsResponseDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const qb = this.newsRepo
      .createQueryBuilder('n')
      .orderBy('n.published_at', 'DESC')
      .limit(limit)
      .offset(offset);

    if (query.source) qb.andWhere('n.source = :source', { source: query.source });
    if (query.category) qb.andWhere('n.category = :category', { category: query.category });

    const [rows, total] = await qb.getManyAndCount();
    const ids = rows.map(r => r.id);

    const relations = ids.length
      ? await this.relationRepo
          .createQueryBuilder('r')
          .where('r.news_id IN (:...ids)', { ids })
          .getMany()
      : [];

    const stockMap = new Map<string, string[]>();
    for (const rel of relations) {
      const list = stockMap.get(rel.newsId) ?? [];
      list.push(rel.stockId);
      stockMap.set(rel.newsId, list);
    }

    return {
      items: rows.map(n => ({
        id: n.id,
        title: n.title,
        summary: n.summary,
        source: n.source,
        url: n.url,
        publishedAt: n.publishedAt,
        category: n.category,
        isMopsPermanent: n.isMopsPermanent,
        relatedStocks: stockMap.get(n.id) ?? [],
      })),
      total,
      page,
      limit,
    };
  }

  async getMops(query: MopsQueryDto): Promise<PaginatedNewsResponseDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    let qb = this.newsRepo
      .createQueryBuilder('n')
      .where('n.source = :source', { source: NewsSource.MOPS });

    if (query.from) qb = qb.andWhere('n.published_at >= :from', { from: query.from });
    if (query.to) qb = qb.andWhere('n.published_at <= :to', { to: `${query.to}T23:59:59` });

    if (query.stockId) {
      qb = qb.innerJoin(
        NewsStockRelationEntity,
        'r',
        'r.news_id = n.id AND r.stock_id = :stockId',
        { stockId: query.stockId },
      );
    }

    const [rows, total] = await qb
      .orderBy('n.published_at', 'DESC')
      .limit(limit)
      .offset(offset)
      .getManyAndCount();

    const ids = rows.map(r => r.id);
    const relations = ids.length
      ? await this.relationRepo
          .createQueryBuilder('r')
          .where('r.news_id IN (:...ids)', { ids })
          .getMany()
      : [];

    const stockMap = new Map<string, string[]>();
    for (const rel of relations) {
      const list = stockMap.get(rel.newsId) ?? [];
      list.push(rel.stockId);
      stockMap.set(rel.newsId, list);
    }

    return {
      items: rows.map(n => ({
        id: n.id,
        title: n.title,
        summary: n.summary,
        source: n.source,
        url: n.url,
        publishedAt: n.publishedAt,
        category: n.category,
        isMopsPermanent: n.isMopsPermanent,
        relatedStocks: stockMap.get(n.id) ?? [],
      })),
      total,
      page,
      limit,
    };
  }
}
