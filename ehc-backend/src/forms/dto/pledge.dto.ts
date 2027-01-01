import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Equals,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const PLEDGE_METHODS = ['ONE_TIME', 'WEEKLY', 'MONTHLY', 'OTHER'] as const;
export type PledgeMethod = (typeof PLEDGE_METHODS)[number];

/** A member's pledge towards a church project, in naira. */
export class PledgeDto {
  @ApiProperty({ example: 'Tomike Kolajo' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @ApiProperty({ example: '0810 235 5043', description: 'WhatsApp number' })
  @IsString()
  @Matches(/^\+?[0-9][0-9 ()-]{6,19}$/, {
    message: 'Enter a phone number, for example 0810 235 5043',
  })
  phone!: string;

  @ApiProperty({ example: 'tomike@example.com' })
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(160)
  email!: string;

  @ApiPropertyOptional({
    example: 250000,
    description: 'The whole pledge in naira. Left out for monthly giving with no end date.',
  })
  @IsOptional()
  @IsInt({ message: 'Enter the amount in whole naira' })
  @Min(1)
  @Max(10_000_000_000)
  amount?: number;

  @ApiProperty({ enum: PLEDGE_METHODS })
  @IsIn(PLEDGE_METHODS)
  method!: PledgeMethod;

  @ApiPropertyOptional({ description: 'How they will redeem it, when method is OTHER' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  methodOther?: string;

  @ApiPropertyOptional({ example: 25000, description: 'Per installment, for weekly or monthly: for monthly giving, the amount each month' })
  @IsOptional()
  @IsInt({ message: 'Enter the installment in whole naira' })
  @Min(1)
  installmentAmount?: number;

  @ApiPropertyOptional({
    example: 5,
    description: 'Monthly giving: the day of the month they give, 1 to 31 (a shorter month uses its last day)',
  })
  @IsOptional()
  @IsInt({ message: 'Choose a day from 1 to 31' })
  @Min(1, { message: 'Choose a day from 1 to 31' })
  @Max(31, { message: 'Choose a day from 1 to 31' })
  payDay?: number;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description: 'When a one-off gift will be made, or a fixed pledge completed. Left out for monthly giving with no end date.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  completeBy?: string;

  @ApiProperty({ description: 'Whether the project team may contact them about the pledge' })
  @IsBoolean()
  contactMe!: boolean;

  @ApiProperty({ description: 'The pledge confirmation, which must be ticked' })
  @Equals(true, { message: 'Please tick the pledge confirmation' })
  confirmed!: boolean;
}
