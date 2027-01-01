import { Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient, QueryResultRow } from 'pg';

@Injectable()
export class Database implements OnModuleDestroy {
  private pool?: Pool;

  private connection() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is required for database operations');
    return this.pool ??= new Pool({ connectionString, max: 4, connectionTimeoutMillis: 4000, statement_timeout: 6000 });
  }

  async query<T extends QueryResultRow = QueryResultRow>(sql: string, values: unknown[] = []) {
    return this.connection().query<T>(sql, values);
  }

  async transaction<T>(run: (client: PoolClient) => Promise<T>) {
    const client = await this.connection().connect();
    try {
      await client.query('BEGIN');
      const result = await run(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async onModuleDestroy() {
    await this.pool?.end();
  }
}

@Module({ providers: [Database], exports: [Database] })
export class DatabaseModule {}
