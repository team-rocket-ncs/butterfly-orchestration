import { IsString, IsOptional, IsBoolean, IsUUID } from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'

export class UpdateDriveItemDto {
  @ApiPropertyOptional({ example: 'Renamed Folder' })
  @IsOptional()
  @IsString()
  name?: string

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  starred?: boolean

  @ApiPropertyOptional({ example: 'uuid-of-new-parent' })
  @IsOptional()
  @IsUUID()
  parentId?: string
}
