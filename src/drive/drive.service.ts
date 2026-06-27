import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common'
import { DriveRepository } from './repositories/drive.repository'
import { CreateDriveItemDto } from './dto/create-drive-item.dto'
import { UpdateDriveItemDto } from './dto/update-drive-item.dto'
import { DriveItemResponseDto, DriveListResponseDto } from './dto/drive-item-response.dto'
import { EventPublisherService } from '../events/event-publisher.service'
import { EventTypes } from '../events/event.types'
import { AuthUser } from '../auth/decorators/current-user.decorator'

@Injectable()
export class DriveService {
  private readonly logger = new Logger(DriveService.name)

  constructor(
    private readonly driveRepository: DriveRepository,
    private readonly eventPublisher: EventPublisherService
  ) {}

  async list(organizationId: string, parentId?: string): Promise<DriveListResponseDto> {
    const items = await this.driveRepository.findItems(organizationId, parentId ?? null)
    return { items: items.map((i) => this.toDto(i)), total: items.length }
  }

  async create(dto: CreateDriveItemDto, user: AuthUser): Promise<DriveItemResponseDto> {
    const existing = await this.driveRepository.findByNameAndParent(dto.name, user.organizationId, dto.parentId)
    if (existing) throw new ConflictException('An item with this name already exists in this location')

    const item = await this.driveRepository.create({
      organizationId: user.organizationId,
      parentId: dto.parentId,
      name: dto.name,
      type: dto.type,
      ownerId: user.sub,
      ownerName: user.email,
    })

    await this.eventPublisher.publish({
      organization_id: user.organizationId,
      event_type: EventTypes.DRIVE_ITEM_CREATED,
      actor_id: user.sub,
      actor_type: 'user',
      payload: { itemId: item.id, name: item.name, type: item.type },
    })

    return this.toDto(item)
  }

  async update(id: string, dto: UpdateDriveItemDto, user: AuthUser): Promise<DriveItemResponseDto> {
    const item = await this.driveRepository.findById(id)
    if (!item) throw new NotFoundException('Drive item not found')

    const updated = await this.driveRepository.update(id, dto)

    await this.eventPublisher.publish({
      organization_id: user.organizationId,
      event_type: EventTypes.DRIVE_ITEM_UPDATED,
      actor_id: user.sub,
      actor_type: 'user',
      payload: { itemId: id, changes: dto },
    })

    return this.toDto(updated)
  }

  async delete(id: string, user: AuthUser): Promise<void> {
    const item = await this.driveRepository.findById(id)
    if (!item) throw new NotFoundException('Drive item not found')

    await this.driveRepository.delete(id)

    await this.eventPublisher.publish({
      organization_id: user.organizationId,
      event_type: EventTypes.DRIVE_ITEM_DELETED,
      actor_id: user.sub,
      actor_type: 'user',
      payload: { itemId: id, name: item.name },
    })
  }

  private toDto(item: any): DriveItemResponseDto {
    const fileExtMap: Record<string, string> = {
      pdf: 'pdf', xlsx: 'xlsx', xls: 'xlsx',
      docx: 'docx', doc: 'docx',
      png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', svg: 'image',
    }
    const ext = item.name?.split('.').pop()?.toLowerCase() ?? ''
    const detectedType = item.type === 'folder' ? 'folder' : (fileExtMap[ext] ?? 'other')

    return {
      id: item.id,
      name: item.name,
      type: detectedType,
      owner: item.ownerId,
      ownerName: item.ownerName ?? undefined,
      modifiedAt: item.updatedAt?.toISOString() ?? item.createdAt.toISOString(),
      size: item.size ?? undefined,
      starred: item.starred ?? false,
      parentId: item.parentId ?? undefined,
      organizationId: item.organizationId,
      createdAt: item.createdAt.toISOString(),
    }
  }
}
