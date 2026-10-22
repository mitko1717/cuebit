import 'reflect-metadata';
import { existsSync } from 'node:fs';
import pg from 'pg';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { Item } from '../entities/item.entity';
import { Occurrence } from '../entities/occurrence.entity';
import { Project } from '../entities/project.entity';
import { User } from '../entities/user.entity';

// bigint (telegram ids) as JS numbers instead of strings.
pg.types.setTypeParser(20, (value) => Number(value));

export const ENTITIES = [User, Project, Item, Occurrence];

/** SSL for public hosts; off for localhost / Railway private network. DATABASE_SSL=disable|require overrides. */
export function sslFor(connectionString: string): false | { rejectUnauthorized: boolean } {
  const override = process.env.DATABASE_SSL;
  const isPrivate = /localhost|127\.0\.0\.1|\.railway\.internal/.test(connectionString);
  const useSsl = override ? override === 'require' : !isPrivate;

  return useSsl ? { rejectUnauthorized: false } : false;
}

export function dataSourceOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    ssl: sslFor(url),
    entities: ENTITIES,
    migrations: [`${__dirname}/migrations/*.{ts,js}`],
    migrationsRun: true,
    synchronize: false,
    extra: { max: Number(process.env.DATABASE_POOL_SIZE || 10) },
  };
}

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

/** Used by the TypeORM CLI (migrations) and the seed script. */
export default new DataSource(dataSourceOptions(process.env.DATABASE_URL ?? ''));
