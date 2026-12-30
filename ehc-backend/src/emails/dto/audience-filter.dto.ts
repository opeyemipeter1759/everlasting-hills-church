import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { ArrayNotEmpty, IsArray, IsBoolean, IsEnum, IsIn, IsOptional, IsString, ValidateIf } from 'class-validator';

/** WORKERS = everyone serving somewhere: any unit member plus every leader
 * (unit leads, department heads/HODs, head ushers, admin/pastoral grants).
 * GROUPS = any mix of roles, units, first-timers and people, each reached once.
 * The composer sends ALL, WORKERS or GROUPS; the single-choice modes remain for
 * older clients. */
export const AUDIENCE_MODES = ['ALL', 'WORKERS', 'GROUPS', 'UNIT', 'ROLE', 'SPECIFIC', 'FIRST_TIMERS'] as const;
export type AudienceMode = (typeof AUDIENCE_MODES)[number];

/** Every role, plus LEADERS: anyone holding a leadership post. */
export const AUDIENCE_ROLES = ['LEADERS', ...Object.values(Role)] as const;
export type AudienceRole = Role | 'LEADERS';

export class AudienceFilterDto {
  @ApiProperty({ enum: AUDIENCE_MODES })
  @IsIn(AUDIENCE_MODES)
  mode!: AudienceMode;

  @ApiPropertyOptional({ enum: AUDIENCE_ROLES, isArray: true, description: 'Roles to include when mode is GROUPS' })
  @IsOptional()
  @IsArray()
  @IsIn(AUDIENCE_ROLES, { each: true })
  roles?: AudienceRole[];

  @ApiPropertyOptional({ type: [String], description: 'Units to include when mode is GROUPS' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  unitIds?: string[];

  @ApiPropertyOptional({ description: 'Include first-timers when mode is GROUPS' })
  @IsOptional()
  @IsBoolean()
  firstTimers?: boolean;

  @ApiPropertyOptional({ description: 'Required when mode is UNIT' })
  @ValidateIf((o) => o.mode === 'UNIT')
  @IsString()
  unitId?: string;

  @ApiPropertyOptional({ enum: Role, description: 'Required when mode is ROLE' })
  @ValidateIf((o) => o.mode === 'ROLE')
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ type: [String], description: 'Member ids — required when mode is SPECIFIC, optional when mode is GROUPS' })
  @ValidateIf((o) => o.mode === 'SPECIFIC' || (o.mode === 'GROUPS' && o.memberIds !== undefined))
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  memberIds?: string[];
}
