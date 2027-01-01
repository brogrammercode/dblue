import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth';
import { ConsistencyModule } from './modules/consistency/consistency';
import { PlatformModule } from './modules/platform/platform';

@Module({ imports: [AuthModule, PlatformModule, ConsistencyModule] })
export class AppModule {}
