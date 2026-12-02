// src/clients/clients.controller.ts
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { ClientsService } from './clients.service';
import type { AuditActorContext } from '../bookings/bookings.service';
import { CreateClientDto, UpdateClientDto } from './dto/client.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';

interface AuthenticatedRequest extends Request {
  user?: {
    id?: string;
    userId?: string;
    sub?: string;
    email?: string;
    role?: string | { name?: string };
  };
}

function extractAuditContext(req: AuthenticatedRequest): AuditActorContext {
  const userId = req.user?.id || req.user?.userId || req.user?.sub || null;
  const rawRole = req.user?.role;
  const role =
    typeof rawRole === 'string' ? rawRole : rawRole?.name || null;

  const forwardedFor = req.headers['x-forwarded-for'];
  const ipFromHeader = Array.isArray(forwardedFor)
    ? forwardedFor[0]
    : forwardedFor?.split(',')[0]?.trim();

  const userAgentHeader = req.headers['user-agent'];
  const userAgent = Array.isArray(userAgentHeader)
    ? userAgentHeader[0]
    : userAgentHeader || null;

  return {
    userId,
    email: req.user?.email || null,
    role,
    ipAddress: ipFromHeader || req.ip || null,
    userAgent,
  };
}

@ApiTags('clients')
@Controller('clients')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get()
  @RequirePermissions('client:read')
  async findAll(
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    return this.clientsService.findAll(search, status);
  }

  @Get(':id')
  @RequirePermissions('client:read')
  async findOne(@Param('id') id: string) {
    return this.clientsService.findOne(id);
  }

  @Post()
  @RequirePermissions('client:create')
  async create(
    @Body() dto: CreateClientDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const auditCtx = extractAuditContext(req);
    return this.clientsService.create(dto, auditCtx);
  }

  @Patch(':id')
  @RequirePermissions('client:update')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateClientDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const auditCtx = extractAuditContext(req);
    return this.clientsService.update(id, dto, auditCtx);
  }

  @Patch(':id/status')
  @RequirePermissions('client:delete')
  async toggleStatus(
    @Param('id') id: string,
    @Body('isActive') isActive: boolean,
    @Req() req: AuthenticatedRequest,
  ) {
    const auditCtx = extractAuditContext(req);
    return this.clientsService.toggleStatus(id, isActive, auditCtx);
  }
}