import { Module, forwardRef } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { QueueConstants } from '../queue/queue.constants'
import { WorkflowController } from './workflow.controller'
import { WorkflowService } from './workflow.service'
import { WorkflowEngineService } from './workflow-engine.service'
import { WorkflowRegistryService } from './workflow-registry.service'
import { WorkflowStepProcessor } from './workflow-step.processor'
import { WorkflowInstanceRepository } from './repositories/workflow-instance.repository'
import { WorkflowStepExecutionRepository } from './repositories/workflow-step-execution.repository'
import { CommonModule } from '../common/common.module'
import { AgentModule } from '../agents/agent.module'
import { ApprovalModule } from '../approval/approval.module'

@Module({
  imports: [
    BullModule.registerQueue({ name: QueueConstants.WORKFLOW_STEP_QUEUE }),
    CommonModule,
    AgentModule,
    forwardRef(() => ApprovalModule),
  ],
  controllers: [WorkflowController],
  providers: [
    WorkflowService,
    WorkflowEngineService,
    WorkflowRegistryService,
    WorkflowStepProcessor,
    WorkflowInstanceRepository,
    WorkflowStepExecutionRepository,
  ],
  exports: [WorkflowService, WorkflowEngineService],
})
export class WorkflowModule {}
