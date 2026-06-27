import { Injectable, ConflictException, NotFoundException } from '@nestjs/common'
import * as bcrypt from 'bcryptjs'
import { UserRepository } from './repositories/user.repository'
import { UserResponseDto } from './dto/user-response.dto'

@Injectable()
export class UsersService {
  constructor(private readonly userRepository: UserRepository) {}

  async findById(id: string): Promise<UserResponseDto> {
    const user = await this.userRepository.findById(id)
    if (!user) throw new NotFoundException('User not found')
    return this.toDto(user)
  }

  async findByEmail(email: string) {
    return this.userRepository.findByEmail(email)
  }

  async create(data: {
    organizationId: string
    departmentId?: string
    email: string
    name: string
    password: string
    role: 'admin' | 'manager' | 'employee' | 'viewer'
  }): Promise<UserResponseDto> {
    const existing = await this.userRepository.findByEmail(data.email)
    if (existing) throw new ConflictException('Email already registered')

    const passwordHash = await bcrypt.hash(data.password, 10)

    const user = await this.userRepository.create({
      organizationId: data.organizationId,
      departmentId: data.departmentId,
      email: data.email,
      name: data.name,
      passwordHash,
      role: data.role,
    })

    return this.toDto(user)
  }

  private toDto(user: any): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      organizationId: user.organizationId,
      departmentId: user.departmentId ?? undefined,
      createdAt: user.createdAt.toISOString(),
    }
  }
}
