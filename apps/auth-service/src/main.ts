import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from '@/common/filters/http-exception.filter';
import { LoggingInterceptor } from '@/common/interceptors/logging.interceptor';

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

  if (config.get('SWAGGER_ENABLED') !== 'false') {
    const docConfig = new DocumentBuilder()
      .setTitle('Auth API')
      .setDescription('會員註冊、登入（一般 + Google OAuth）、JWT 管理、自選股')
      .setVersion('1.0.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'access-token',
      )
      .addTag('認證', '註冊、登入、Token 刷新、登出')
      .addTag('Google OAuth', 'Google 第三方登入')
      .addTag('使用者', '個人資料管理')
      .addTag('自選股', '自選股 CRUD')
      .addTag('價格警示', '價格/成交量警示 CRUD')
      .addTag('系統', '健康檢查')
      .build();

    const document = SwaggerModule.createDocument(app, docConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
    logger.log('Swagger UI available at /api/docs');
  }

  const port = config.get<number>('PORT') ?? 3001;
  await app.listen(port);
  logger.log(`Auth Service running on port ${port}`);
}
bootstrap();
