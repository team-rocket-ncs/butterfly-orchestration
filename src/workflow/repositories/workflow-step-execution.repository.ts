import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../common/prisma.service'

@Injectable()
export class WorkflowStepExecutionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    instanceId: string
    stepKey: string
    capability: string
    status: string
    input?: Record<string, unknown> | null
  }) {
    return this.prisma.workflowStepExecution.create({
      data: {
        instanceId: data.instanceId,
        stepKey: data.stepKey,
        capability: data.capability,
        status: data.status as any,
        input: data.input as any,
      },
    })
  }

  async findByInstanceId(instanceId: string) {
    return this.prisma.workflowStepExecution.findMany({
      where: { instanceId },
      orderBy: { startedAt: 'asc' },
    })
  }

  async findByInstanceAndStep(instanceId: string, stepKey: string) {
    return this.prisma.workflowStepExecution.findFirst({
      where: { instanceId, stepKey },
    })
  }

  async updateOutput(id: string, data: {
    status: string
    output?: Record<string, unknown> | null
    error?: string | null
    completedAt?: Date | null
  }) {
    const updateData: Record<string, unknown> = { status: data.status as any }

    if (data.output !== undefined) updateData.output = data.output
    if (data.error !== undefined) updateData.error = data.error
    if (['completed', 'failed', 'skipped'].includes(data.status)) {
      updateData.completedAt = data.completedAt || new Date()
    }

    return this.prisma.workflowStepExecution.update({
      where: { id },
      data: updateData as any,
    })
  }

  async countByInstanceId(instanceId: string) {
    return this.prisma.workflowStepExecution.count({
      where: { instanceId },
    })
  }

  async findLastWaitingForApproval(instanceId: string) {
    return this.prisma.workflowStepExecution.findFirst({
      where: { instanceId, status: 'waiting_approval' },
      orderBy: { completedAt: 'desc' },
    })
  }
}
