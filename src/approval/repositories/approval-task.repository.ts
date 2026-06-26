import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../common/prisma.service'

@Injectable()
export class ApprovalTaskRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    stepExecutionId: string
    instanceId: string
    assignedRole: string
    aiRecommendation?: Record<string, unknown>
  }) {
    return this.prisma.approvalTask.create({
      data: {
        stepExecutionId: data.stepExecutionId,
        instanceId: data.instanceId,
        assignedRole: data.assignedRole,
        aiRecommendation: data.aiRecommendation as any,
        status: 'pending',
      },
    })
  }

  async findById(id: string) {
    return this.prisma.approvalTask.findUnique({ where: { id } })
  }

  async findByStatus(status: string) {
    return this.prisma.approvalTask.findMany({
      where: { status: status as any },
      orderBy: { createdAt: 'desc' },
    })
  }

  async findByInstanceId(instanceId: string) {
    return this.prisma.approvalTask.findMany({
      where: { instanceId },
      orderBy: { createdAt: 'asc' },
    })
  }

  async update(
    id: string,
    data: {
      status?: string
      decision?: string | null
      decisionReason?: string | null
      decidedBy?: string | null
      decidedAt?: Date | null
    }
  ) {
    return this.prisma.approvalTask.update({
      where: { id },
      data: {
        ...(data.status && { status: data.status as any }),
        ...(data.decision !== undefined && { decision: data.decision }),
        ...(data.decisionReason !== undefined && { decisionReason: data.decisionReason }),
        ...(data.decidedBy !== undefined && { decidedBy: data.decidedBy }),
        ...(data.decidedAt !== undefined && { decidedAt: data.decidedAt }),
      },
    })
  }
}
