import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { Logger, Module } from '@nestjs/common';
import { ConfigModule, type ConfigType } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { appConfig } from '../config/app.config';
import { ItemsModule } from '../items/items.module';
import { ItemsService } from '../items/items.service';
import { TransferService, type ExportData } from '../items/transfer.service';
import { UsersModule } from '../users/users.module';
import { UsersService } from '../users/users.service';
import { dataSourceOptions } from './data-source';

/** Only data access — no bot polling, no scheduler. */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig] }),
    TypeOrmModule.forRootAsync({
      inject: [appConfig.KEY],
      useFactory: (config: ConfigType<typeof appConfig>) => dataSourceOptions(config.databaseUrl),
    }),
    UsersModule,
    ItemsModule,
  ],
})
class SeedModule {}

/**
 * Imports a Cuebit JSON file into one user's space (creates the user if needed).
 * Usage: npm run seed -- [file] [telegramId]   (defaults: seed/seed.json, first of ADMIN_IDS)
 */
async function main(): Promise<void> {
  const logger = new Logger('seed');
  const file = process.argv[2] ?? 'seed/seed.json';
  const app = await NestFactory.createApplicationContext(SeedModule, { logger: ['error', 'warn', 'log'] });
  const config = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);
  const telegramId = Number(process.argv[3] ?? config.adminIds[0]);

  if (!Number.isFinite(telegramId)) {
    throw new Error('Pass a Telegram id: npm run seed -- seed/seed.json <telegramId> (or set ADMIN_IDS)');
  }

  const users = app.get(UsersService);
  const resolved = await users.resolve({ id: telegramId }, telegramId);

  if (!resolved) {
    throw new Error('Registration is closed for this id');
  }

  if (resolved.created) {
    await app.get(ItemsService).createDefaults(resolved.user);
  }

  const data = JSON.parse(readFileSync(file, 'utf8')) as ExportData;
  const result = await app.get(TransferService).import(resolved.user, data);

  logger.log(`${file} → user ${telegramId}: projects ${result.projects}, created ${result.created}, updated ${result.updated}`);
  await app.close();
}

void main();
