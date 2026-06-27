import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { WorkflowModule } from './workflow/workflow.module'
import { ApprovalModule } from './approval/approval.module'
import { AuditModule } from './audit/audit.module'
import { EventsModule } from './events/events.module'
import { QueueModule } from './queue/queue.module'
import { AgentModule } from './agents/agent.module'
import { SeedModule } from './seed/seed.module'
import { CommonModule } from './common/common.module'
import { UsersModule } from './users/users.module'
import { AuthModule } from './auth/auth.module'
import { DriveModule } from './drive/drive.module'
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard'
import { HealthController } from './health.controller'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    CommonModule,
    QueueModule,
    EventsModule,
    AgentModule,
    WorkflowModule,
    ApprovalModule,
    AuditModule,
    SeedModule,
    UsersModule,
    AuthModule,
    DriveModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
