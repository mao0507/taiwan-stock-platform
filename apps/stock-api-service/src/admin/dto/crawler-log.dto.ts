import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class CrawlerLogDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  crawlerName: string;

  @ApiProperty()
  runAt: Date;

  @ApiProperty({ enum: ['success', 'failed', 'partial'] })
  status: 'success' | 'failed' | 'partial';

  @ApiProperty({ nullable: true })
  recordsCount: number | null;

  @ApiProperty({ nullable: true })
  errorMessage: string | null;

  @ApiProperty({ nullable: true })
  durationMs: number | null;
}

export class TriggerCrawlerDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  crawlerName: string;
}

export class TriggerCrawlerResultDto {
  @ApiProperty()
  count: number;
}
