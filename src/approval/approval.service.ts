import { Injectable, Logger, NotFoundException, BadRequestException, Inject, forwardRef } from '@nestjs/common'
import { ApprovalTaskRepository } from './repositories/approval-task.repository'
import { EventPublisherService } from '../events/event-publisher.service'
import { EventTypes } from '../events/event.types'
import { WorkflowEngineService } from '../workflow/workflow-engine.service'

@Injectable()
export class ApprovalService {
  private readonly logger = new Logger(ApprovalService.name)

  constructor(
    private readonly taskRepo: ApprovalTaskRepository,
    private readonly eventPublisher: EventPublisherService,
    @Inject(forwardRef(() => WorkflowEngineService))
    private readonly workflowEngine: WorkflowEngineService
  ) {}

  async createApprovalTask(data: {
    step_execution_id: string
    instance_id: string
    assigned_role: string
    ai_recommendation?: Record<string, unknown>
  }) {
    const task = await this.taskRepo.create({
      stepExecutionId: data.step_execution_id,
      instanceId: data.instance_id,
      assignedRole: data.assigned_role,
      aiRecommendation: data.ai_recommendation,
    })

    await this.eventPublisher.publish({
      organization_id: '',
      instance_id: data.instance_id,
      event_type: EventTypes.APPROVAL_TASK_CREATED,
      actor_type: 'system',
      payload: {
        approval_task_id: task.id,
        instance_id: data.instance_id,
        step_execution_id: data.step_execution_id,
        assigned_role: data.assigned_role,
      },
    })

    return task
  }

  async getPendingTasks() {
    return this.taskRepo.findByStatus('pending')
  }

  async getTasksByInstance(instanceId: string) {
    return this.taskRepo.findByInstanceId(instanceId)
  }

  async decide(
    taskId: string,
    dto: { decision: 'approved' | 'rejected'; reason?: string; decided_by?: string }
  ): Promise<void> {
    const task = await this.taskRepo.findById(taskId)
    if (!task) {
      throw new NotFoundException(`Approval task ${taskId} not found`)
    }

    if (task.status !== 'pending') {
      throw new BadRequestException(`Task ${taskId} is already ${task.status}`)
    }

    await this.taskRepo.update(taskId, {
      status: dto.decision,
      decision: dto.decision,
      decisionReason: dto.reason || null,
      decidedBy: dto.decided_by || null,
      decidedAt: new Date(),
    })

    const eventType = dto.decision === 'approved'
      ? EventTypes.STEP_APPROVED
      : EventTypes.STEP_REJECTED

    await this.eventPublisher.publish({
      organization_id: '',
      instance_id: task.instanceId,
      event_type: eventType,
      actor_type: 'user',
      actor_id: dto.decided_by,
      payload: {
        approval_task_id: taskId,
        step_execution_id: task.stepExecutionId,
        decision: dto.decision,
        reason: dto.reason,
      },
    })

    await this.workflowEngine.resumeAfterApproval(task.instanceId, '', dto.decision)
  }
}
