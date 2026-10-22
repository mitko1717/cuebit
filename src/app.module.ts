import { Module } from '@nestjs/common';
import { ConfigModule, type ConfigType } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { appConfig } from './config/app.config';
import { dataSourceOptions } from './database/data-source';
import { HealthController } from './health/health.controller';
import { SchedulerModule } from './scheduler/scheduler.module';
import { BotModule } from './telegram/bot.module';
import { TelegramModule } from './telegram/telegram.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig] }),
    TypeOrmModule.forRootAsync({
      inject: [appConfig.KEY],
      useFactory: (config: ConfigType<typeof appConfig>) => dataSourceOptions(config.databaseUrl),
    }),
    ScheduleModule.forRoot(),
    TelegramModule,
    SchedulerModule,
    BotModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
