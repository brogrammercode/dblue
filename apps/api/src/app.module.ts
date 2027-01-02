import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth';
import { ChatModule } from './modules/chat/chat';
import { InboxModule } from './modules/notifications/inbox';
import { NotificationDeliveryModule } from './modules/notifications/delivery';
import { ConsistencyModule } from './modules/consistency/consistency';
import { PlatformModule } from './modules/platform/platform';
import { ScheduledJobsModule } from './modules/scheduled-jobs/scheduled-jobs';

@Module({ imports: [AuthModule, PlatformModule, ConsistencyModule, ScheduledJobsModule, ChatModule, InboxModule, NotificationDeliveryModule] })
export class AppModule {}
