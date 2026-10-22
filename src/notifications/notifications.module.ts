import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChecksModule } from '../checks/checks.module';
import { Occurrence } from '../entities/occurrence.entity';
import { ItemsModule } from '../items/items.module';
import { UsersModule } from '../users/users.module';
import { CheckAlertsService } from './check-alerts.service';
import { DeliveryService } from './delivery.service';
import { DigestService } from './digest.service';
import { DueProcessor } from './due-processor.service';
import { OccurrenceActionsService } from './occurrence-actions.service';
import { OccurrencesService } from './occurrences.service';
import { PlanService } from './plan.service';

@Module({
  imports: [TypeOrmModule.forFeature([Occurrence]), ItemsModule, ChecksModule, UsersModule],
  providers: [
    OccurrencesService,
    PlanService,
    DeliveryService,
    OccurrenceActionsService,
    CheckAlertsService,
    DigestService,
    DueProcessor,
  ],
  exports: [OccurrencesService, PlanService, DeliveryService, OccurrenceActionsService, CheckAlertsService, DueProcessor],
})
export class NotificationsModule {}
