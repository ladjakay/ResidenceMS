// src/clients/clients.service.ts
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { AuditActorContext } from '../bookings/bookings.service';
import { CreateClientDto, UpdateClientDto } from './dto/client.dto';

@Injectable()
export class ClientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(search?: string, status?: string) {
    const where: Prisma.TenantWhereInput = {};

    if (status === 'active') {
      where.isActive = true;
    } else if (status === 'desactive') {
      where.isActive = false;
    }

    if (search && search.trim() !== '') {
      const query = search.trim();
      where.OR = [
        { firstName: { contains: query, mode: 'insensitive' } },
        { lastName: { contains: query, mode: 'insensitive' } },
        { phone: { contains: query, mode: 'insensitive' } },
        { email: { contains: query, mode: 'insensitive' } },
      ];
    }

    return this.prisma.tenant.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { bookings: true },
        },
      },
    });
  }

  async findOne(id: string) {
    const client = await this.prisma.tenant.findUnique({
      where: { id },
      include: { bookings: true },
    });

    if (!client) {
      throw new NotFoundException('Client introuvable.');
    }

    return client;
  }

  async create(dto: CreateClientDto, auditCtx?: AuditActorContext) {
    const emailFormatted =
      dto.email && dto.email.trim() !== '' ? dto.email.trim() : null;
    const phoneFormatted =
      dto.phone && dto.phone.trim() !== '' ? dto.phone.trim() : dto.phone;

    try {
      const createdClient = await this.prisma.tenant.create({
        data: {
          ...dto,
          email: emailFormatted,
          phone: phoneFormatted,
        },
      });

      await this.auditService.log({
        actorId: auditCtx?.userId ?? null,
        actorEmail: auditCtx?.email ?? null,
        actorRole: auditCtx?.role ?? null,
        action: 'CLIENT_CREATED',
        entity: 'Client',
        entityId: createdClient.id,
        ipAddress: auditCtx?.ipAddress ?? null,
        userAgent: auditCtx?.userAgent ?? null,
        details: {
          firstName: createdClient.firstName,
          lastName: createdClient.lastName,
          phone: createdClient.phone,
          email: createdClient.email,
          isActive: createdClient.isActive,
        },
      });

      return createdClient;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = (error.meta?.target as string[]) || [];
        if (target.includes('email')) {
          throw new ConflictException('Un client avec cet email existe déjà.');
        }
        if (target.includes('phone')) {
          throw new ConflictException(
            'Un client avec ce numéro de téléphone existe déjà.',
          );
        }
        throw new ConflictException(
          'Un client avec ces informations existe déjà.',
        );
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateClientDto, auditCtx?: AuditActorContext) {
    const existingClient = await this.findOne(id);

    const dataToUpdate: Prisma.TenantUpdateInput = { ...dto };

    if (dto.email !== undefined) {
      dataToUpdate.email =
        dto.email && dto.email.trim() !== '' ? dto.email.trim() : null;
    }
    if (dto.phone !== undefined) {
      dataToUpdate.phone =
        dto.phone && dto.phone.trim() !== '' ? dto.phone.trim() : dto.phone;
    }

    try {
      const updatedClient = await this.prisma.tenant.update({
        where: { id },
        data: dataToUpdate,
      });

      await this.auditService.log({
        actorId: auditCtx?.userId ?? null,
        actorEmail: auditCtx?.email ?? null,
        actorRole: auditCtx?.role ?? null,
        action: 'CLIENT_UPDATED',
        entity: 'Client',
        entityId: updatedClient.id,
        ipAddress: auditCtx?.ipAddress ?? null,
        userAgent: auditCtx?.userAgent ?? null,
        details: {
          before: {
            firstName: existingClient.firstName,
            lastName: existingClient.lastName,
            phone: existingClient.phone,
            email: existingClient.email,
          },
          after: {
            firstName: updatedClient.firstName,
            lastName: updatedClient.lastName,
            phone: updatedClient.phone,
            email: updatedClient.email,
          },
        },
      });

      return updatedClient;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = (error.meta?.target as string[]) || [];
        if (target.includes('email')) {
          throw new ConflictException(
            'Un autre client utilise déjà cet email.',
          );
        }
        if (target.includes('phone')) {
          throw new ConflictException(
            'Un autre client utilise déjà ce numéro de téléphone.',
          );
        }
        throw new ConflictException(
          "Conflit d'unicité sur les informations du client.",
        );
      }
      throw error;
    }
  }

  async toggleStatus(
    id: string,
    isActive: boolean,
    auditCtx?: AuditActorContext,
  ) {
    const existingClient = await this.findOne(id);

    const updatedClient = await this.prisma.tenant.update({
      where: { id },
      data: { isActive },
    });

    await this.auditService.log({
      actorId: auditCtx?.userId ?? null,
      actorEmail: auditCtx?.email ?? null,
      actorRole: auditCtx?.role ?? null,
      action: isActive ? 'CLIENT_ACTIVATED' : 'CLIENT_DEACTIVATED',
      entity: 'Client',
      entityId: updatedClient.id,
      ipAddress: auditCtx?.ipAddress ?? null,
      userAgent: auditCtx?.userAgent ?? null,
      details: {
        firstName: updatedClient.firstName,
        lastName: updatedClient.lastName,
        phone: updatedClient.phone,
        previousIsActive: existingClient.isActive,
        newIsActive: updatedClient.isActive,
      },
    });

    return updatedClient;
  }
}