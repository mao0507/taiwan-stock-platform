import {
  Injectable, ConflictException,
  NotFoundException, ForbiddenException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WatchlistEntity } from '@/common/database/entities/watchlist.entity';
import { AddWatchlistDto } from './dto/add-watchlist.dto';
import { UpdateWatchlistDto } from './dto/update-watchlist.dto';

@Injectable()
export class WatchlistService {
  private readonly logger = new Logger(WatchlistService.name);

  constructor(
    @InjectRepository(WatchlistEntity)
    private watchlistRepo: Repository<WatchlistEntity>,
  ) {}

  async getWatchlist(userId: string) {
    const items = await this.watchlistRepo.find({
      where: { userId },
      order: { addedAt: 'DESC' },
    });

    return items.map((item) => ({
      id: item.id,
      stockId: item.stockId,
      note: item.note,
      addedAt: item.addedAt.toISOString(),
    }));
  }

  async addToWatchlist(userId: string, dto: AddWatchlistDto) {
    const existing = await this.watchlistRepo.findOne({
      where: { userId, stockId: dto.stockId },
    });

    if (existing) {
      throw new ConflictException(`${dto.stockId} 已在自選股清單中`);
    }

    const item = await this.watchlistRepo.save({
      userId,
      stockId: dto.stockId,
      note: dto.note ?? null,
    });

    this.logger.log(`User ${userId} added ${dto.stockId} to watchlist`);

    return {
      id: item.id,
      stockId: item.stockId,
      note: item.note,
      addedAt: item.addedAt.toISOString(),
    };
  }

  async removeFromWatchlist(userId: string, stockId: string) {
    const item = await this.watchlistRepo.findOne({
      where: { userId, stockId },
    });

    if (!item) {
      throw new NotFoundException(`${stockId} 不在自選股清單中`);
    }

    if (item.userId !== userId) {
      throw new ForbiddenException('無權限刪除此自選股');
    }

    await this.watchlistRepo.remove(item);
    this.logger.log(`User ${userId} removed ${stockId} from watchlist`);
  }

  async updateNote(userId: string, stockId: string, dto: UpdateWatchlistDto) {
    const item = await this.watchlistRepo.findOne({
      where: { userId, stockId },
    });

    if (!item) {
      throw new NotFoundException(`${stockId} 不在自選股清單中`);
    }

    if (item.userId !== userId) {
      throw new ForbiddenException('無權限更新此自選股');
    }

    item.note = dto.note !== undefined ? dto.note : item.note;
    await this.watchlistRepo.save(item);

    return {
      id: item.id,
      stockId: item.stockId,
      note: item.note,
      addedAt: item.addedAt.toISOString(),
    };
  }
}
