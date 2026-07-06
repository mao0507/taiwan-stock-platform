import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, IsEnum, IsNumber, Min } from 'class-validator';
import { AlertType } from '@/common/database/entities/user-alert.entity';

export class CreateAlertDto {
  @ApiProperty({ example: '2330', description: '股票代號（4~6 碼）' })
  @IsString()
  @Length(4, 6, { message: '股票代號格式不正確' })
  stockId: string;

  @ApiProperty({ enum: AlertType, example: AlertType.PRICE_ABOVE })
  @IsEnum(AlertType)
  alertType: AlertType;

  @ApiProperty({ example: 1000, description: '觸發門檻（價格或成交量）' })
  @IsNumber()
  @Min(0)
  threshold: number;
}
