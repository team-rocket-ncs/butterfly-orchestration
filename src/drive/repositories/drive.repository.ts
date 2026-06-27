import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../common/prisma.service'

@Injectable()
export class DriveRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findItems(organizationId: string, parentId?: string | null) {
    const where: any = { organizationId }
    if (parentId === undefined || parentId === null) {
      where.parentId = null
    } else {
      where.parentId = parentId
    }
    return this.prisma.driveItem.findMany({ where, orderBy: [{ type: 'asc' }, { name: 'asc' }] })
  }

  async findById(id: string) {
    return this.prisma.driveItem.findUnique({ where: { id } })
  }

  async findByNameAndParent(name: string, organizationId: string, parentId?: string | null) {
    const where: any = { name, organizationId }
    if (parentId) where.parentId = parentId
    else where.parentId = null
    return this.prisma.driveItem.findFirst({ where })
  }

  async create(data: {
    organizationId: string
    parentId?: string
    name: string
    type: string
    ownerId: string
    ownerName?: string
    size?: string
    starred?: boolean
  }) {
    return this.prisma.driveItem.create({ data })
  }

  async update(id: string, data: { name?: string; starred?: boolean; parentId?: string }) {
    return this.prisma.driveItem.update({ where: { id }, data })
  }

  async delete(id: string) {
    return this.prisma.driveItem.delete({ where: { id } })
  }
}
