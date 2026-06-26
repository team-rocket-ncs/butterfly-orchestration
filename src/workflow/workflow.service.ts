import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import { Queue } from 'bullmq'
import { v4 as uuidv4 } from 'uuid'
import { WorkflowInstanceRepository } from './repositories/workflow-instance.repository'
import { WorkflowStepExecutionRepository } from './repositories/workflow-step-execution.repository'
import { WorkflowRegistryService } from './workflow-registry.service'
import { WorkflowEngineService } from './workflow-engine.service'
import { EventPublisherService } from '../events/event-publisher.service'
import { EventTypes } from '../events/event.types'
import { QueueConstants, StepJobPayload } from '../queue/queue.constants'
import { TriggerWorkflowDto } from './dto/trigger-workflow.dto'
import { WorkflowInstanceDto, WorkflowStepExecutionDto } from './dto/workflow-instance.dto'

@Injectable()
export class WorkflowService {
  private readonly logger = new Logger(WorkflowService.name)

  constructor(
    @InjectQueue(QueueConstants.WORKFLOW_STEP_QUEUE)
    private readonly stepQueue: Queue<StepJobPayload>,
    private readonly instanceRepo: WorkflowInstanceRepository,
    private readonly stepExecutionRepo: WorkflowStepExecutionRepository,
    private readonly registryService: WorkflowRegistryService,
    private readonly engineService: WorkflowEngineService,
    private readonly eventPublisher: EventPublisherService
  ) {}

  async trigger(dto: TriggerWorkflowDto): Promise<WorkflowInstanceDto> {
    const spec = await this.registryService.getLatestSpecification(dto.template_id)
    if (!spec) {
      throw new NotFoundException(`No specification found for template ${dto.template_id}`)
    }

    const orgId = dto.organization_id || uuidv4()
    const instance = await this.instanceRepo.create({
      specificationId: spec.id,
      organizationId: orgId,
      triggeredBy: dto.triggered_by || null,
      context: dto.context,
    })

    await this.instanceRepo.updateStatus(instance.id, 'pending')

    await this.eventPublisher.publish({
      organization_id: orgId,
      instance_id: instance.id,
      event_type: EventTypes.WORKFLOW_CREATED,
      actor_type: 'user',
      actor_id: dto.triggered_by,
      payload: {
        template_id: dto.template_id,
        specification_id: spec.id,
        context: dto.context,
      },
    })

    const specJson = spec.spec as { steps?: Array<{ key: string }> }
    const firstStepKey = specJson.steps?.[0]?.key
    if (!firstStepKey) {
      throw new BadRequestException('Workflow specification has no steps')
    }

    const workflowSpec: { steps: Array<{ key: string; capability: string; input_mapping: Record<string, string>; on_success?: string; on_failure?: string; requires_human_approval?: boolean; approver_role?: string }> } = {
      steps: (specJson.steps || []).map((s: any) => ({
        key: s.key,
        capability: s.capability,
        input_mapping: s.input_mapping || {},
        on_success: s.on_success,
        on_failure: s.on_failure,
        requires_human_approval: s.requires_human_approval,
        approver_role: s.approver_role,
      })),
    }

    await this.engineService.startWorkflow(instance.id, workflowSpec, orgId)

    return this.getInstance(instance.id)
  }

  async list(): Promise<WorkflowInstanceDto[]> {
    const instances = await this.instanceRepo.findAll()
    return Promise.all(instances.map((i) => this.toDto(i)))
  }

  async getInstance(id: string): Promise<WorkflowInstanceDto> {
    const instance = await this.instanceRepo.findById(id)
    if (!instance) {
      throw new NotFoundException(`Workflow instance ${id} not found`)
    }
    return this.toDto(instance)
  }

  async cancel(id: string): Promise<WorkflowInstanceDto> {
    const instance = await this.instanceRepo.findById(id)
    if (!instance) {
      throw new NotFoundException(`Workflow instance ${id} not found`)
    }

    if (!['pending', 'running', 'paused_for_approval'].includes(instance.status)) {
      throw new BadRequestException(`Cannot cancel workflow in status ${instance.status}`)
    }

    await this.instanceRepo.updateStatus(id, 'cancelled')

    await this.eventPublisher.publish({
      organization_id: instance.organizationId,
      instance_id: id,
      event_type: EventTypes.WORKFLOW_CANCELLED,
      actor_type: 'system',
      payload: { reason: 'Manually cancelled' },
    })

    return this.getInstance(id)
  }

  async getTimeline(instanceId: string) {
    const instance = await this.instanceRepo.findById(instanceId)
    if (!instance) {
      throw new NotFoundException(`Workflow instance ${instanceId} not found`)
    }
    return instance
  }

  async listTemplates() {
    return this.registryService.listTemplates()
  }

  private async toDto(instance: {
    id: string
    specificationId: string
    organizationId: string
    triggeredBy: string | null
    status: string
    context: unknown
    startedAt: Date | null
    completedAt: Date | null
    createdAt: Date
  }): Promise<WorkflowInstanceDto> {
    const steps = await this.stepExecutionRepo.findByInstanceId(instance.id)

    return {
      id: instance.id,
      template_id: instance.specificationId,
      specification_id: instance.specificationId,
      organization_id: instance.organizationId,
      status: instance.status,
      context: (instance.context || {}) as Record<string, unknown>,
      started_at: instance.startedAt?.toISOString() || null,
      completed_at: instance.completedAt?.toISOString() || null,
      created_at: instance.createdAt.toISOString(),
      steps: steps.map((s) => ({
        id: s.id,
        step_key: s.stepKey,
        capability: s.capability,
        status: s.status,
        input: s.input as Record<string, unknown> | null,
        output: s.output as Record<string, unknown> | null,
        error: s.error,
        started_at: s.startedAt?.toISOString() || null,
        completed_at: s.completedAt?.toISOString() || null,
      })),
    }
  }
}
