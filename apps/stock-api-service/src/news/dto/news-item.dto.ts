import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NewsSource, NewsCategory } from '@/common/database/entities/news.entity';

export class NewsItemDto {
  @ApiProperty() id: string;
  @ApiProperty() title: string;
  @ApiPropertyOptional() summary: string | null;
  @ApiProperty({ enum: NewsSource }) source: NewsSource;
  @ApiProperty() url: string;
  @ApiProperty() publishedAt: Date;
  @ApiProperty({ enum: NewsCategory }) category: NewsCategory;
  @ApiPropertyOptional() isMopsPermanent?: boolean;
  @ApiPropertyOptional({ type: [String] }) relatedStocks?: string[];
}

export class PaginatedNewsResponseDto {
  @ApiProperty({ type: [NewsItemDto] }) items: NewsItemDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
}
