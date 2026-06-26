import { Processor, WorkerHost } from '@nestjs/bullmq'
import { Job } from 'bullmq'
import { Logger } from '@nestjs/common'
import { WorkflowEngineService } from './workflow-engine.service'
import { QueueConstants, StepJobPayload } from '../queue/queue.constants'

@Processor(QueueConstants.WORKFLOW_STEP_QUEUE)
export class WorkflowStepProcessor extends WorkerHost {
  private readonly logger = new Logger(WorkflowStepProcessor.name)

  constructor(private readonly engineService: WorkflowEngineService) {
    super()
  }

  async process(job: Job<StepJobPayload>): Promise<void> {
    const { workflow_instance_id, step_key } = job.data
    this.logger.log(`Processing step ${step_key} for instance ${workflow_instance_id}`)

    try {
      await this.engineService.executeStep(job.data)
    } catch (error) {
      this.logger.error(
        `Step ${step_key} failed: ${error.message}`,
        error.stack
      )
      throw error
    }
  }
}
