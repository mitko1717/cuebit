import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChecksModule } from '../checks/checks.module';
import { Occurrence } from '../entities/occurrence.entity';
import { ItemsModule } from '../items/items.module';
import { UsersModule } from '../users/users.module';
import { NotificationsService } from './notifications.service';
import { OccurrencesService } from './occurrences.service';
import { PlanService } from './plan.service';

@Module({
  imports: [TypeOrmModule.forFeature([Occurrence]), ItemsModule, ChecksModule, UsersModule],
  providers: [NotificationsService, OccurrencesService, PlanService],
  exports: [NotificationsService, OccurrencesService, PlanService],
})
export class NotificationsModule {}
