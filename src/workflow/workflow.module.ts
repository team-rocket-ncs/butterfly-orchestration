import { Module, forwardRef } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { QueueConstants } from '../queue/queue.constants'
import { WorkflowController } from './workflow.controller'
import { WorkflowService } from './workflow.service'
import { WorkflowEngineService } from './workflow-engine.service'
import { WorkflowRegistryService } from './workflow-registry.service'
import { WorkflowStepProcessor } from './workflow-step.processor'
import { WorkflowAgentService } from './workflow-agent.service'
import { WorkflowInstanceRepository } from './repositories/workflow-instance.repository'
import { WorkflowStepExecutionRepository } from './repositories/workflow-step-execution.repository'
import { WorkflowGateway } from '../events/workflow.gateway'
import { CommonModule } from '../common/common.module'
import { ApprovalModule } from '../approval/approval.module'
import { AgentModule } from '../agents/agent.module'

@Module({
  imports: [
    BullModule.registerQueue({ name: QueueConstants.WORKFLOW_STEP_QUEUE }),
    CommonModule,
    forwardRef(() => ApprovalModule),
    AgentModule,
  ],
  controllers: [WorkflowController],
  providers: [
    WorkflowService,
    WorkflowEngineService,
    WorkflowRegistryService,
    WorkflowStepProcessor,
    WorkflowAgentService,
    WorkflowInstanceRepository,
    WorkflowStepExecutionRepository,
    WorkflowGateway,
  ],
  exports: [WorkflowService, WorkflowEngineService],
})
export class WorkflowModule {}
