import {
  Injectable, NotFoundException, ForbiddenException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserAlertEntity } from '@/common/database/entities/user-alert.entity';
import { CreateAlertDto } from './dto/create-alert.dto';

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(
    @InjectRepository(UserAlertEntity)
    private alertRepo: Repository<UserAlertEntity>,
  ) {}

  private toDto(item: UserAlertEntity) {
    return {
      id: item.id,
      stockId: item.stockId,
      alertType: item.alertType,
      threshold: Number(item.threshold),
      isTriggered: item.isTriggered,
      isActive: item.isActive,
      createdAt: item.createdAt.toISOString(),
    };
  }

  async getAlerts(userId: string) {
    const items = await this.alertRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return items.map((item) => this.toDto(item));
  }

  async createAlert(userId: string, dto: CreateAlertDto) {
    const item = await this.alertRepo.save({
      userId,
      stockId: dto.stockId,
      alertType: dto.alertType,
      threshold: dto.threshold,
    });
    this.logger.log(`User ${userId} created alert ${dto.alertType} ${dto.stockId} @ ${dto.threshold}`);
    return this.toDto(item);
  }

  async deleteAlert(userId: string, id: string): Promise<void> {
    const item = await this.alertRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('警示不存在');
    if (item.userId !== userId) throw new ForbiddenException('無權限刪除此警示');

    await this.alertRepo.remove(item);
    this.logger.log(`User ${userId} deleted alert ${id}`);
  }

  async resetAlert(userId: string, id: string) {
    const item = await this.alertRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('警示不存在');
    if (item.userId !== userId) throw new ForbiddenException('無權限更新此警示');

    item.isTriggered = false;
    await this.alertRepo.save(item);
    return this.toDto(item);
  }

  /** 供 checker 排程使用：所有啟用中且尚未觸發的警示 */
  async getActiveAlerts(): Promise<UserAlertEntity[]> {
    return this.alertRepo.find({ where: { isActive: true, isTriggered: false } });
  }

  async markTriggered(id: string): Promise<void> {
    await this.alertRepo.update({ id }, { isTriggered: true });
  }
}
