import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { GiftEntryStatus, GiftPairGroup } from '@prisma/client';
import { IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class SetGiftDrawTargetDto {
  @ApiProperty({ description: 'The new countdown deadline as an ISO date-time' })
  @IsDateString()
  targetDate!: string;
}

export class EmailGiftPartnersDto {
  @ApiProperty({ example: '2026-12-26', description: 'The day gifts are exchanged (Lagos), named in the email' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Choose the gift exchange date.' })
  date!: string;
}

export class RedoGiftDrawDto {
  @ApiPropertyOptional({ enum: GiftPairGroup, description: 'Only reshuffle this group; both when left out' })
  @IsOptional()
  @IsEnum(GiftPairGroup)
  group?: GiftPairGroup;
}

export class SetGiftReceiverDto {
  @ApiProperty({ description: 'Member id the giver should buy for instead' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  receiverId!: string;
}

export class ReplaceInGiftPairsDto {
  @ApiProperty({ description: 'Member id of the active member who takes their place' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  replacementId!: string;
}

export class MoveGiftPairGroupDto {
  @ApiProperty({ enum: GiftPairGroup, description: 'The group to move them to' })
  @IsEnum(GiftPairGroup)
  group!: GiftPairGroup;
}

export class GiftCandidatesQueryDto {
  @ApiPropertyOptional({ description: 'Name to search for; at least two letters' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export enum GiftActivity {
  GIFT_EXCHANGE = 'GIFT_EXCHANGE',
  PICNIC = 'PICNIC',
}

export class ListGiftEntriesQueryDto {
  @ApiPropertyOptional({ enum: GiftEntryStatus, description: 'Only entries with this status' })
  @IsOptional()
  @IsEnum(GiftEntryStatus)
  status?: GiftEntryStatus;

  @ApiPropertyOptional({ enum: GiftActivity, description: 'Only members who chose this activity' })
  @IsOptional()
  @IsEnum(GiftActivity)
  activity?: GiftActivity;
}

export class RejectGiftEntryDto {
  @ApiPropertyOptional({ maxLength: 300, description: 'Why the entry was rejected; shown to the member' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
