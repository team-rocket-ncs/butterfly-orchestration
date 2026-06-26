import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../common/prisma.service'

@Injectable()
export class WorkflowInstanceRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    specificationId: string
    organizationId: string
    triggeredBy: string | null
    context: Record<string, unknown>
  }) {
    return this.prisma.workflowInstance.create({
      data: {
        specificationId: data.specificationId,
        organizationId: data.organizationId,
        triggeredBy: data.triggeredBy,
        context: data.context as any,
        status: 'pending',
      },
    })
  }

  async findById(id: string) {
    return this.prisma.workflowInstance.findUnique({ where: { id } })
  }

  async findAll() {
    return this.prisma.workflowInstance.findMany({
      orderBy: { createdAt: 'desc' },
    })
  }

  async updateStatus(id: string, status: string) {
    const updateData: Record<string, unknown> = { status: status as any }

    if (status === 'running') {
      updateData.startedAt = new Date()
    } else if (['completed', 'failed', 'cancelled'].includes(status)) {
      updateData.completedAt = new Date()
    }

    return this.prisma.workflowInstance.update({
      where: { id },
      data: updateData as any,
    })
  }
}
