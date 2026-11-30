import { IsEnum, IsNotEmpty, IsOptional, IsNumber, Min, IsString } from 'class-validator';
import { BookingStatus } from '@prisma/client';

export class UpdateBookingStatusDto {
  @IsEnum(BookingStatus, {
    message: 'Le statut fourni est invalide.',
  })
  @IsNotEmpty()
  status: BookingStatus;

  @IsOptional()
  @IsNumber({}, { message: 'Le montant payé doit être un nombre.' })
  @Min(0, { message: 'Le montant payé ne peut pas être inférieur à 0.' })
  paidAmount?: number;

  @IsOptional()
  @IsString()
  cancellationReason?: string;
}