import { Injectable, Logger, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcryptjs'
import { UsersService } from '../users/users.service'
import { EventPublisherService } from '../events/event-publisher.service'
import { EventTypes } from '../events/event.types'
import { LoginDto } from './dto/login.dto'
import { RegisterDto } from './dto/register.dto'
import { AuthResponseDto } from './dto/auth-response.dto'
import { JwtPayload } from './strategies/jwt.strategy'

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly eventPublisher: EventPublisherService
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const user = await this.usersService.create({
      organizationId: dto.organizationId ?? 'default',
      departmentId: dto.departmentId,
      email: dto.email,
      name: dto.name,
      password: dto.password,
      role: 'employee',
    })

    const accessToken = this.signToken(user.id, user.email, user.role, user.organizationId)

    await this.eventPublisher.publish({
      organization_id: user.organizationId,
      event_type: EventTypes.USER_REGISTERED,
      actor_id: user.id,
      actor_type: 'user',
      payload: { email: user.email, name: user.name },
    })

    return { accessToken, user }
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.usersService.findByEmail(dto.email)
    if (!user) throw new UnauthorizedException('Invalid credentials')

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash)
    if (!passwordValid) throw new UnauthorizedException('Invalid credentials')

    const accessToken = this.signToken(user.id, user.email, user.role, user.organizationId)

    await this.eventPublisher.publish({
      organization_id: user.organizationId,
      event_type: EventTypes.USER_LOGGED_IN,
      actor_id: user.id,
      actor_type: 'user',
      payload: { email: user.email },
    })

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        organizationId: user.organizationId,
        departmentId: user.departmentId ?? undefined,
        createdAt: user.createdAt.toISOString(),
      },
    }
  }

  async getProfile(userId: string) {
    return this.usersService.findById(userId)
  }

  private signToken(sub: string, email: string, role: string, organizationId: string): string {
    const payload: JwtPayload = { sub, email, role, organizationId }
    return this.jwtService.sign(payload)
  }
}
