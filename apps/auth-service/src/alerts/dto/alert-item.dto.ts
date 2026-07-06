import { ApiProperty } from '@nestjs/swagger';
import { AlertType } from '@/common/database/entities/user-alert.entity';

export class AlertItemDto {
  @ApiProperty({ example: 'uuid-v4' })
  id: string;

  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ enum: AlertType, example: AlertType.PRICE_ABOVE })
  alertType: AlertType;

  @ApiProperty({ example: 1000 })
  threshold: number;

  @ApiProperty({ example: false })
  isTriggered: boolean;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: '2026-07-02T08:00:00.000Z' })
  createdAt: string;
}
