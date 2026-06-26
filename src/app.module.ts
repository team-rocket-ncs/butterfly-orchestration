import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { WorkflowModule } from './workflow/workflow.module'
import { ApprovalModule } from './approval/approval.module'
import { AuditModule } from './audit/audit.module'
import { EventsModule } from './events/events.module'
import { QueueModule } from './queue/queue.module'
import { AgentModule } from './agents/agent.module'
import { SeedModule } from './seed/seed.module'
import { CommonModule } from './common/common.module'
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
  ],
  controllers: [HealthController],
})
export class AppModule {}
