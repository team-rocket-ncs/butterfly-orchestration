import { Injectable, Logger } from '@nestjs/common'
import { PrismaService } from '../common/prisma.service'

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
}
