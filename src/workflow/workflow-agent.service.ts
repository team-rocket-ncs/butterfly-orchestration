import { Injectable, Logger } from '@nestjs/common'
import { v4 as uuidv4 } from 'uuid'
import { AgentHttpService, CapabilityRequest, CapabilityResponse } from '../agents/agent-http.service'
import { WorkflowRegistryService } from './workflow-registry.service'
import { WorkflowInstanceRepository } from './repositories/workflow-instance.repository'
import { WorkflowStepExecutionRepository } from './repositories/workflow-step-execution.repository'
import { WorkflowEngineService } from './workflow-engine.service'
import { EventPublisherService } from '../events/event-publisher.service'
import { EventTypes } from '../events/event.types'
import { AgentTriggerWorkflowDto } from './dto/agent-trigger-workflow.dto'
import { WorkflowService } from './workflow.service'

interface AgentGeneratedStep {
  key: string
  label: string
  capability: string
  input_mapping: Record<string, string>
  on_success?: string
  on_failure?: string
  requires_human_approval?: boolean
  approver_role?: string
  description?: string
}

interface AgentGeneratedSpec {
  workflow_name: string
  description: string
  steps: AgentGeneratedStep[]
}

@Injectable()
export class WorkflowAgentService {
  private readonly logger = new Logger(WorkflowAgentService.name)

  constructor(
    private readonly agentHttpService: AgentHttpService,
    private readonly registryService: WorkflowRegistryService,
    private readonly instanceRepo: WorkflowInstanceRepository,
    private readonly stepExecutionRepo: WorkflowStepExecutionRepository,
    private readonly engineService: WorkflowEngineService,
    private readonly eventPublisher: EventPublisherService,
    private readonly workflowService: WorkflowService
  ) {}

  async createAndTriggerFromAgent(dto: AgentTriggerWorkflowDto, userId: string, orgId: string) {
    const spec = await this.generateWorkflowSpec(dto, orgId)

    const template = await this.registryService.createTemplate({
      organizationId: orgId,
      departmentId: null,
      name: spec.workflow_name,
      description: spec.description,
      type: dto.isDepartmentSpecific ? 'department_specific' : 'generic',
      createdBy: userId,
      spec: spec,
    })

    const instance = await this.instanceRepo.create({
      specificationId: template.specId,
      organizationId: orgId,
      triggeredBy: userId,
      context: { ...dto.fields, title: dto.title, type: dto.type, department: dto.department },
    })

    await this.instanceRepo.updateStatus(instance.id, 'pending')

    await this.eventPublisher.publish({
      organization_id: orgId,
      instance_id: instance.id,
      event_type: EventTypes.WORKFLOW_CREATED,
      actor_type: 'user',
      actor_id: userId,
      payload: {
        template_id: template.templateId,
        specification_id: template.specId,
        agent_generated: true,
        workflow_name: spec.workflow_name,
      },
    })

    const workflowSpec = {
      steps: spec.steps.map((s) => ({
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

    return this.workflowService.getInstance(instance.id)
  }

  private async generateWorkflowSpec(
    dto: AgentTriggerWorkflowDto,
    _orgId: string
  ): Promise<AgentGeneratedSpec> {
    const contextPayload = {
      type: dto.type,
      isDepartmentSpecific: dto.isDepartmentSpecific,
      department: dto.department,
      title: dto.title,
      notes: dto.notes,
      fields: dto.fields,
    }

    const request: CapabilityRequest = {
      workflow_instance_id: 'generation',
      step_key: 'workflow_design',
      capability: 'workflow_designer',
      organization_id: _orgId,
      input: contextPayload,
      context: { user_request: dto.title, fields: dto.fields },
    }

    this.logger.log(`Calling workflow_designer agent for: "${dto.title}"`)

    let agentResponse: CapabilityResponse
    try {
      agentResponse = await this.agentHttpService.callCapability(request)
    } catch (error: any) {
      this.logger.warn(`Agent workflow designer unavailable, using fallback spec. Error: ${error.message}`)
      return this.buildFallbackSpec(dto)
    }

    if (!agentResponse.success || !agentResponse.output?.spec) {
      this.logger.warn('Agent returned no spec, using fallback')
      return this.buildFallbackSpec(dto)
    }

    const generatedSpec = agentResponse.output.spec as AgentGeneratedSpec
    this.logger.log(`Agent generated workflow: "${generatedSpec.workflow_name}" with ${generatedSpec.steps.length} steps`)
    return generatedSpec
  }

  private buildFallbackSpec(dto: AgentTriggerWorkflowDto): AgentGeneratedSpec {
    const isDept = dto.isDepartmentSpecific && dto.department
    const deptName = dto.department || 'Generic'

    const steps: AgentGeneratedStep[] = [
      {
        key: 'validate_input',
        label: 'Validate Request',
        capability: 'policy_validation',
        input_mapping: { request_data: '$.context.title' },
        on_success: 'retrieve_policies',
        on_failure: 'notify_rejected',
        description: 'Validate the request meets basic requirements',
      },
      {
        key: 'retrieve_policies',
        label: 'Retrieve Policies',
        capability: 'knowledge_retrieval',
        input_mapping: { query: '$.context.title', department: '$.context.department' },
        on_success: 'analyze_request',
        on_failure: 'notify_rejected',
        description: 'Retrieve relevant policies and guidelines',
      },
      {
        key: 'analyze_request',
        label: 'Analyze Request',
        capability: 'request_analysis',
        input_mapping: { request_data: '$.context.title', department: '$.context.department' },
        on_success: 'recommend_decision',
        on_failure: 'notify_rejected',
        description: 'Analyze the request against policies',
      },
      {
        key: 'recommend_decision',
        label: 'Recommend Decision',
        capability: 'approval_recommendation',
        input_mapping: { request_data: '$.context.title', department: '$.context.department' },
        on_success: 'notify_approved',
        on_failure: 'notify_rejected',
        requires_human_approval: true,
        approver_role: 'manager',
        description: 'Generate approval recommendation',
      },
      {
        key: 'notify_approved',
        label: 'Approved',
        capability: 'notification',
        input_mapping: { status: '', message: '' },
        description: 'Request has been approved',
      },
      {
        key: 'notify_rejected',
        label: 'Rejected',
        capability: 'notification',
        input_mapping: { status: '', message: '' },
        description: 'Request has been rejected',
      },
    ]

    return {
      workflow_name: `${isDept ? deptName : 'Generic'} Workflow — ${dto.title}`,
      description: `Auto-generated ${isDept ? deptName.toLowerCase() : 'generic'} workflow for: ${dto.title}`,
      steps,
    }
  }
}
