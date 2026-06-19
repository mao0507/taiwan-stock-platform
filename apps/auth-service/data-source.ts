import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';

dotenv.config();

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env['DATABASE_URL'],
  entities: ['src/common/database/entities/*.entity.ts'],
  migrations: ['src/common/database/migrations/*.ts'],
  synchronize: false,
});
