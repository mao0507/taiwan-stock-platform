import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';
import { AlertCheckerService } from './alert-checker.service';
import { AuthCoreModule } from '@/auth/auth-core.module';
import { UserAlertEntity } from '@/common/database/entities/user-alert.entity';

@Module({
  imports: [
    AuthCoreModule,
    TypeOrmModule.forFeature([UserAlertEntity]),
  ],
  controllers: [AlertsController],
  providers: [AlertsService, AlertCheckerService],
})
export class AlertsModule {}
