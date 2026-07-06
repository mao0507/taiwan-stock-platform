import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AlertsService } from './alerts.service';
import { AlertType, UserAlertEntity } from '@/common/database/entities/user-alert.entity';

interface LatestQuote {
  close: number;
  volume: number;
}

@Injectable()
export class AlertCheckerService {
  private readonly logger = new Logger(AlertCheckerService.name);

  constructor(private readonly alertsService: AlertsService) {}

  // 盤中每 15 分檢查一次（09:00-13:45）
  @Cron('*/15 9-13 * * mon-fri', { timeZone: 'Asia/Taipei' })
  async handleCheck(): Promise<void> {
    const alerts = await this.alertsService.getActiveAlerts();
    if (alerts.length === 0) return;

    const byStock = new Map<string, UserAlertEntity[]>();
    for (const alert of alerts) {
      const list = byStock.get(alert.stockId) ?? [];
      list.push(alert);
      byStock.set(alert.stockId, list);
    }

    let triggeredCount = 0;
    for (const [stockId, stockAlerts] of byStock) {
      const quote = await this.fetchLatestQuote(stockId);
      if (!quote) continue;

      for (const alert of stockAlerts) {
        if (this.isTriggered(alert, quote)) {
          await this.alertsService.markTriggered(alert.id);
          triggeredCount += 1;
        }
      }
    }

    if (triggeredCount > 0) {
      this.logger.log(`Alert check: ${triggeredCount} 筆警示觸發`);
    }
  }

  private isTriggered(alert: UserAlertEntity, quote: LatestQuote): boolean {
    const threshold = Number(alert.threshold);
    switch (alert.alertType) {
      case AlertType.PRICE_ABOVE:
        return quote.close >= threshold;
      case AlertType.PRICE_BELOW:
        return quote.close <= threshold;
      case AlertType.VOLUME_ABOVE:
        return quote.volume >= threshold;
      default:
        return false;
    }
  }

  private async fetchLatestQuote(stockId: string): Promise<LatestQuote | null> {
    const baseUrl = process.env['STOCK_API_URL'] ?? 'http://stock-api-service:3002';
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 10000);
      const res = await fetch(`${baseUrl}/api/stocks/${encodeURIComponent(stockId)}/quote?limit=1`, {
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) return null;

      const rows = (await res.json()) as Array<{ close: number; volume: number }>;
      const latest = rows[rows.length - 1];
      if (!latest) return null;

      return { close: latest.close, volume: latest.volume };
    } catch (e) {
      this.logger.warn(`取得 ${stockId} 最新報價失敗: ${(e as Error).message}`);
      return null;
    }
  }
}
