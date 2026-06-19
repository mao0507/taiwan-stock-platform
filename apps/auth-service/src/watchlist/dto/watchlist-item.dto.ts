import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WatchlistItemDto {
  @ApiProperty({ example: 'uuid-v4' })
  id: string;

  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiPropertyOptional({ example: '長期持有，關注 AI 相關動態' })
  note: string | null;

  @ApiProperty({ example: '2025-01-01T08:00:00.000Z' })
  addedAt: string;
}
