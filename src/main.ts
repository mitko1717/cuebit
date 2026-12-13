import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SchedulerService } from './scheduler/scheduler.service';
import { BotService } from './telegram/bot.service';

/** Railway cron mode: handle updates queued since the last run, process what is due, exit. */
async function runOnce(): Promise<void> {
  const logger = new Logger('RunOnce');
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const updates = await app.get(BotService).drainUpdates();

    logger.log(`updates handled: ${updates}`);
  } catch (error) {
    logger.error(`updates failed: ${(error as Error).message}`);
  }

  await app.get(SchedulerService).tick();
  await app.close();
}

async function serve(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 3000));
}

async function bootstrap(): Promise<void> {
  if (process.env.RUN_ONCE !== 'true') return serve();

  await runOnce();
  process.exit(0);
}

void bootstrap();
