import { Controller, Get, Post, Patch, Delete, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger'
import { DriveService } from './drive.service'
import { CreateDriveItemDto } from './dto/create-drive-item.dto'
import { UpdateDriveItemDto } from './dto/update-drive-item.dto'
import { DriveItemResponseDto, DriveListResponseDto } from './dto/drive-item-response.dto'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { AuthUser } from '../auth/decorators/current-user.decorator'

@ApiTags('drive')
@ApiBearerAuth()
@Controller('drive')
export class DriveController {
  constructor(private readonly driveService: DriveService) {}

  @Get('items')
  @ApiOperation({ summary: 'List drive items (files and folders)' })
  @ApiResponse({ status: 200, type: DriveListResponseDto })
  @ApiQuery({ name: 'folderId', required: false, description: 'Filter by parent folder ID' })
  async list(
    @CurrentUser() user: AuthUser,
    @Query('folderId') folderId?: string
  ): Promise<DriveListResponseDto> {
    return this.driveService.list(user.organizationId, folderId)
  }

  @Post('items')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a drive item (folder or file record)' })
  @ApiResponse({ status: 201, type: DriveItemResponseDto })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateDriveItemDto
  ): Promise<DriveItemResponseDto> {
    return this.driveService.create(dto, user)
  }

  @Patch('items/:id')
  @ApiOperation({ summary: 'Update a drive item (rename, move, star)' })
  @ApiResponse({ status: 200, type: DriveItemResponseDto })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateDriveItemDto
  ): Promise<DriveItemResponseDto> {
    return this.driveService.update(id, dto, user)
  }

  @Delete('items/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a drive item' })
  @ApiResponse({ status: 204, description: 'Item deleted' })
  async delete(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser
  ): Promise<void> {
    return this.driveService.delete(id, user)
  }
}
