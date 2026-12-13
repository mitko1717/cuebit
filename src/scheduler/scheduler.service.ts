import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { appConfig } from '../config/app.config';
import { DueProcessor } from '../notifications/due-processor.service';

const JOB_NAME = 'cuebit-tick';

/**
 * One tick (default: top of every hour) processes everything that is due for all users.
 * Item times are therefore effectively rounded up to the tick: "18:30" fires at 19:00 with an hourly tick.
 */
@Injectable()
export class SchedulerService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SchedulerService.name);
  private running = false;

  constructor(
    private readonly due: DueProcessor,
    private readonly registry: SchedulerRegistry,
    @Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.runOnce) return;

    const job = CronJob.from({
      cronTime: this.config.tickCron,
      onTick: () => this.tick(),
      timeZone: 'UTC',
    });

    this.registry.addCronJob(JOB_NAME, job);
    job.start();
    this.logger.log(`tick "${this.config.tickCron}" (UTC)`);

    // Catch up right away after a deploy / restart instead of waiting for the next tick.
    void this.tick();
  }

  async tick(now = new Date()): Promise<void> {
    if (this.running) return;

    this.running = true;

    try {
      const processed = await this.due.processDue(now);

      await this.due.processSnoozed(now);
      await this.due.processEscalations(now);
      await this.due.retryFailedSends();

      if (processed > 0) this.logger.log(`tick: ${processed} item(s)`);
    } catch (error) {
      this.logger.error(`tick failed: ${(error as Error).message}`, (error as Error).stack);
    } finally {
      this.running = false;
    }
  }
}
