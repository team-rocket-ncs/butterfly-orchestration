import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import { Queue } from 'bullmq'
import { WorkflowInstanceRepository } from './repositories/workflow-instance.repository'
import { WorkflowStepExecutionRepository } from './repositories/workflow-step-execution.repository'
import { WorkflowRegistryService } from './workflow-registry.service'
import { EventPublisherService } from '../events/event-publisher.service'
import { EventTypes } from '../events/event.types'
import { QueueConstants, StepJobPayload } from '../queue/queue.constants'
import { AgentHttpService, CapabilityRequest, CapabilityResponse } from '../agents/agent-http.service'
import { ApprovalService } from '../approval/approval.service'
import { WorkflowGateway } from '../events/workflow.gateway'

interface WorkflowStep {
  key: string
  capability: string
  input_mapping: Record<string, string>
  on_success?: string
  on_failure?: string
  requires_human_approval?: boolean
  approver_role?: string
}

interface WorkflowSpec {
  steps: WorkflowStep[]
}

@Injectable()
export class WorkflowEngineService {
  private readonly logger = new Logger(WorkflowEngineService.name)

  constructor(
    @InjectQueue(QueueConstants.WORKFLOW_STEP_QUEUE)
    private readonly stepQueue: Queue<StepJobPayload>,
    private readonly instanceRepo: WorkflowInstanceRepository,
    private readonly stepExecutionRepo: WorkflowStepExecutionRepository,
    private readonly registryService: WorkflowRegistryService,
    private readonly eventPublisher: EventPublisherService,
    private readonly agentHttpService: AgentHttpService,
    @Inject(forwardRef(() => ApprovalService))
    private readonly approvalService: ApprovalService,
    private readonly workflowGateway: WorkflowGateway
  ) {}

  async startWorkflow(
    instanceId: string,
    spec: WorkflowSpec,
    organizationId: string
  ): Promise<void> {
    const firstStep = spec.steps[0]

    await this.stepExecutionRepo.create({
      instanceId,
      stepKey: firstStep.key,
      capability: firstStep.capability,
      status: 'pending',
    })

    await this.instanceRepo.updateStatus(instanceId, 'running')

    await this.eventPublisher.publish({
      organization_id: organizationId,
      instance_id: instanceId,
      event_type: EventTypes.WORKFLOW_STARTED,
      actor_type: 'system',
      payload: { first_step_key: firstStep.key },
    })

    await this.stepQueue.add(
      QueueConstants.WORKFLOW_STEP_QUEUE,
      {
        workflow_instance_id: instanceId,
        step_key: firstStep.key,
        specification_id: '',
        organization_id: organizationId,
        attempt: 1,
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: false,
        removeOnFail: false,
      }
    )
  }

  async resumeAfterApproval(
    instanceId: string,
    _stepKey: string,
    decision: 'approved' | 'rejected'
  ): Promise<void> {
    const instance = await this.instanceRepo.findById(instanceId)
    if (!instance) {
      throw new Error(`Instance ${instanceId} not found`)
    }

    const spec = await this.getSpecForInstance(instance.specificationId)

    const waitingStepExec = await this.stepExecutionRepo.findLastWaitingForApproval(instanceId)
    if (!waitingStepExec) {
      throw new Error(`No step waiting for approval found for instance ${instanceId}`)
    }

    const waitingStep = spec.steps.find((s) => s.key === waitingStepExec.stepKey)
    if (!waitingStep) {
      throw new Error(`Step ${waitingStepExec.stepKey} not found in specification`)
    }

    const stepStatus = decision === 'approved' ? 'completed' : 'failed'
    await this.stepExecutionRepo.updateOutput(waitingStepExec.id, {
      status: stepStatus,
    })

    this.workflowGateway.emitStepUpdate(instanceId, {
      step_key: waitingStepExec.stepKey,
      status: stepStatus,
      timestamp: new Date().toISOString(),
    })

    const nextStepKey = decision === 'approved' ? waitingStep.on_success : waitingStep.on_failure

    if (!nextStepKey) {
      await this.completeWorkflow(instanceId, instance.organizationId)
      return
    }

    await this.enqueueNextStep(instanceId, nextStepKey, instance.organizationId, spec.steps)
  }

  async executeStep(payload: StepJobPayload): Promise<void> {
    const { workflow_instance_id, step_key, organization_id, attempt } = payload
    this.logger.log(`Executing step ${step_key} for instance ${workflow_instance_id} (attempt ${attempt})`)

    const instance = await this.instanceRepo.findById(workflow_instance_id)
    if (!instance) {
      throw new Error(`Instance ${workflow_instance_id} not found`)
    }

    const spec = await this.getSpecForInstance(instance.specificationId)
    const step = spec.steps.find((s) => s.key === step_key)
    if (!step) {
      throw new Error(`Step ${step_key} not found in specification`)
    }

    const stepExecution = await this.stepExecutionRepo.findByInstanceAndStep(
      workflow_instance_id,
      step_key
    )
    if (!stepExecution) {
      throw new Error(`Step execution record not found for ${step_key}`)
    }

    await this.eventPublisher.publish({
      organization_id,
      instance_id: workflow_instance_id,
      event_type: EventTypes.STEP_STARTED,
      actor_type: 'system',
      payload: { step_key, capability: step.capability, attempt },
    })

    await this.stepExecutionRepo.updateOutput(stepExecution.id, {
      status: 'running',
    })

    this.workflowGateway.emitStepUpdate(workflow_instance_id, {
      step_key,
      status: 'running',
      timestamp: new Date().toISOString(),
    })

    const context = (instance.context || {}) as Record<string, unknown>
    const input = this.resolveInputMapping(step.input_mapping, context)

    const agentRequest: CapabilityRequest = {
      workflow_instance_id,
      step_key,
      capability: step.capability,
      organization_id,
      input,
      context,
    }

    let agentResponse: CapabilityResponse
    try {
      await this.eventPublisher.publish({
        organization_id,
        instance_id: workflow_instance_id,
        event_type: EventTypes.AGENT_CAPABILITY_CALLED,
        actor_type: 'agent',
        payload: { capability: step.capability, step_key },
      })

      agentResponse = await this.agentHttpService.callCapability(agentRequest)

      await this.eventPublisher.publish({
        organization_id,
        instance_id: workflow_instance_id,
        event_type: EventTypes.AGENT_CAPABILITY_COMPLETED,
        actor_type: 'agent',
        payload: {
          capability: step.capability,
          confidence: agentResponse.confidence,
          metadata: agentResponse.metadata,
        },
      })
    } catch (error: any) {
      this.logger.error(`Step ${step_key} failed: ${error.message}`)

      await this.stepExecutionRepo.updateOutput(stepExecution.id, {
        status: 'failed',
        error: error.message,
      })

      this.workflowGateway.emitStepUpdate(workflow_instance_id, {
        step_key,
        status: 'failed',
        error: error.message,
        timestamp: new Date().toISOString(),
      })

      await this.eventPublisher.publish({
        organization_id,
        instance_id: workflow_instance_id,
        event_type: EventTypes.STEP_FAILED,
        actor_type: 'system',
        payload: { step_key, capability: step.capability, error: error.message, attempt },
      })

      if (step.on_failure) {
        await this.enqueueNextStep(workflow_instance_id, step.on_failure, organization_id, spec.steps)
      } else {
        await this.instanceRepo.updateStatus(workflow_instance_id, 'failed')
        await this.eventPublisher.publish({
          organization_id,
          instance_id: workflow_instance_id,
          event_type: EventTypes.WORKFLOW_FAILED,
          actor_type: 'system',
          payload: { failed_step_key: step_key, error: error.message },
        })
      }
      return
    }

    const requiresApproval = step.requires_human_approval && agentResponse.success

    await this.stepExecutionRepo.updateOutput(stepExecution.id, {
      status: requiresApproval ? 'waiting_approval' : 'completed',
      output: agentResponse.output,
    })

    this.workflowGateway.emitStepUpdate(workflow_instance_id, {
      step_key,
      status: requiresApproval ? 'waiting_approval' : 'completed',
      output: agentResponse.output,
      confidence: agentResponse.confidence,
      reasoning: agentResponse.reasoning,
      timestamp: new Date().toISOString(),
    })

    if (requiresApproval) {
      await this.instanceRepo.updateStatus(workflow_instance_id, 'paused_for_approval')

      const approvalTask = await this.approvalService.createApprovalTask({
        step_execution_id: stepExecution.id,
        instance_id: workflow_instance_id,
        assigned_role: step.approver_role || 'manager',
        ai_recommendation: agentResponse.output,
      })

      this.workflowGateway.emitWorkflowStatus(workflow_instance_id, {
        status: 'paused_for_approval',
        timestamp: new Date().toISOString(),
      })

      await this.eventPublisher.publish({
        organization_id,
        instance_id: workflow_instance_id,
        event_type: EventTypes.STEP_WAITING_APPROVAL,
        actor_type: 'system',
        payload: {
          step_key,
          capability: step.capability,
          approval_task_id: approvalTask.id,
          assigned_role: step.approver_role || 'manager',
        },
      })
      return
    }

    await this.eventPublisher.publish({
      organization_id,
      instance_id: workflow_instance_id,
      event_type: EventTypes.STEP_COMPLETED,
      actor_type: 'system',
      payload: {
        step_key,
        capability: step.capability,
        output: agentResponse.output,
        confidence: agentResponse.confidence,
      },
    })

    const nextStepKey = agentResponse.success ? step.on_success : step.on_failure

    if (!nextStepKey) {
      await this.completeWorkflow(workflow_instance_id, organization_id)
      return
    }

    await this.enqueueNextStep(workflow_instance_id, nextStepKey, organization_id, spec.steps)
  }

  private async completeWorkflow(instanceId: string, organizationId: string): Promise<void> {
    await this.instanceRepo.updateStatus(instanceId, 'completed')

    this.workflowGateway.emitWorkflowStatus(instanceId, {
      status: 'completed',
      timestamp: new Date().toISOString(),
    })

    const stepCount = await this.stepExecutionRepo.countByInstanceId(instanceId)

    await this.eventPublisher.publish({
      organization_id: organizationId,
      instance_id: instanceId,
      event_type: EventTypes.WORKFLOW_COMPLETED,
      actor_type: 'system',
      payload: { step_count: stepCount },
    })

    this.logger.log(`Workflow ${instanceId} completed`)
  }

  private async enqueueNextStep(
    instanceId: string,
    stepKey: string,
    organizationId: string,
    specSteps?: WorkflowStep[]
  ): Promise<void> {
    const existingStep = await this.stepExecutionRepo.findByInstanceAndStep(instanceId, stepKey)

    const capability = specSteps?.find((s) => s.key === stepKey)?.capability || ''

    if (!existingStep) {
      await this.stepExecutionRepo.create({
        instanceId,
        stepKey,
        capability,
        status: 'pending',
      })
    }

    await this.stepQueue.add(
      QueueConstants.WORKFLOW_STEP_QUEUE,
      {
        workflow_instance_id: instanceId,
        step_key: stepKey,
        specification_id: '',
        organization_id: organizationId,
        attempt: 1,
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: false,
        removeOnFail: false,
      }
    )
  }

  private async getSpecForInstance(specificationId: string): Promise<WorkflowSpec> {
    const spec = await this.registryService.getSpecificationById(specificationId)
    if (!spec) {
      throw new Error(`Specification ${specificationId} not found`)
    }
    return spec.spec as unknown as WorkflowSpec
  }

  private resolveInputMapping(
    mapping: Record<string, string>,
    context: Record<string, unknown>
  ): Record<string, unknown> {
    const result: Record<string, unknown> = {}

    for (const [key, path] of Object.entries(mapping)) {
      if (path.startsWith('$.context.')) {
        const contextKey = path.replace('$.context.', '')
        result[key] = context[contextKey]
      } else {
        result[key] = path
      }
    }

    return result
  }
}
