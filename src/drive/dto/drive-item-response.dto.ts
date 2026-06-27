import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class DriveItemResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty({ enum: ['folder', 'pdf', 'xlsx', 'docx', 'image', 'other'] })
  type: string

  @ApiProperty()
  owner: string

  @ApiPropertyOptional()
  ownerName?: string

  @ApiProperty()
  modifiedAt: string

  @ApiPropertyOptional()
  size?: string

  @ApiProperty()
  starred: boolean

  @ApiPropertyOptional()
  parentId?: string

  @ApiProperty()
  organizationId: string

  @ApiProperty()
  createdAt: string
}

export class DriveListResponseDto {
  @ApiProperty({ type: [DriveItemResponseDto] })
  items: DriveItemResponseDto[]

  @ApiProperty()
  total: number
}
