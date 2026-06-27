import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../common/prisma.service'

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } })
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } })
  }

  async create(data: {
    organizationId: string
    departmentId?: string
    email: string
    name: string
    passwordHash: string
    role: 'admin' | 'manager' | 'employee' | 'viewer'
  }) {
    return this.prisma.user.create({ data })
  }
}
