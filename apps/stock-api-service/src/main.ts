import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { LoggingInterceptor } from '@/common/interceptors/logging.interceptor';
import { GlobalExceptionFilter } from '@/common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const swaggerEnabled = config.get<string>('SWAGGER_ENABLED') !== 'false';
  if (swaggerEnabled) {
    const docConfig = new DocumentBuilder()
      .setTitle('台股行情 API')
      .setDescription(
        '提供大盤總覽、個股行情（K線）、三大法人、融資融券、選股篩選、個股新聞等盤後資料。\n\n' +
        '資料來源：TWSE、TPEX、MOPS、鉅亨網、Yahoo 股市'
      )
      .setVersion('1.0.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: '請輸入 Auth Service 回傳的 access_token',
        },
        'access-token',
      )
      .addServer('http://localhost:3002', '本地開發')
      .addServer('https://api.yourdomain.com', '正式環境')
      .addTag('系統', '健康檢查')
      .addTag('大盤', '加權指數、類股熱力圖、歷史走勢')
      .addTag('個股', '股票搜尋、K線、法人、融資券、新聞')
      .addTag('法人', '三大法人排行、連買連賣篩選')
      .addTag('融資融券', '融資增減排行、高券資比篩選')
      .addTag('選股', '多條件選股篩選器')
      .addTag('新聞', '市場新聞、MOPS 重大訊息')
      .build();

    const document = SwaggerModule.createDocument(app, docConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        docExpansion: 'none',
      },
      customSiteTitle: '台股行情 API Docs',
    });

    logger.log('Swagger UI available at /api/docs');
  }

  const port = config.get<number>('PORT') ?? 3002;
  await app.listen(port);
  logger.log(`Stock API running on port ${port}`);
}
bootstrap();
