import { IsString, IsNotEmpty, IsEnum, IsOptional, IsUUID } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class CreateDriveItemDto {
  @ApiProperty({ example: 'My Folder' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({ enum: ['folder', 'file'] })
  @IsEnum(['folder', 'file'])
  type: 'folder' | 'file'

  @ApiPropertyOptional({ example: 'uuid-of-parent' })
  @IsOptional()
  @IsUUID()
  parentId?: string
}
