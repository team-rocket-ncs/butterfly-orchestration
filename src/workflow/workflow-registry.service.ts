import { Injectable, Logger } from '@nestjs/common'
import { PrismaService } from '../common/prisma.service'
import { v4 as uuidv4 } from 'uuid'

@Injectable()
export class WorkflowRegistryService {
  private readonly logger = new Logger(WorkflowRegistryService.name)

  constructor(private readonly prisma: PrismaService) {}

  async getLatestSpecification(templateId: string) {
    return this.prisma.workflowSpecification.findFirst({
      where: { templateId },
      orderBy: { version: 'desc' },
    })
  }

  async getSpecificationById(id: string) {
    return this.prisma.workflowSpecification.findUnique({ where: { id } })
  }

  async listTemplates() {
    return this.prisma.workflowTemplate.findMany({
      include: {
        specifications: {
          orderBy: { version: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  async createTemplate(data: {
    organizationId: string
    departmentId: string | null
    name: string
    description: string
    type: 'generic' | 'department_specific'
    createdBy: string
    spec: { workflow_name: string; description: string; steps: any[] }
  }) {
    const templateId = uuidv4()
    const specId = uuidv4()

    const steps = (data.spec.steps || []).map((s: any) => ({
      key: s.key,
      capability: s.capability,
      input_mapping: s.input_mapping || {},
      on_success: s.on_success,
      on_failure: s.on_failure,
      requires_human_approval: s.requires_human_approval || false,
      approver_role: s.approver_role || null,
      description: s.description || null,
    }))

    await this.prisma.workflowTemplate.create({
      data: {
        id: templateId,
        organizationId: data.organizationId,
        departmentId: data.departmentId,
        name: data.name,
        description: data.description,
        type: data.type,
        createdBy: data.createdBy,
        specifications: {
          create: {
            id: specId,
            version: 1,
            spec: { steps },
            publishedBy: data.createdBy,
            changelog: 'Agent-generated workflow specification',
          },
        },
      },
    })

    return { templateId, specId }
  }
}
