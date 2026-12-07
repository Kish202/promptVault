import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsDateString, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { BILLING_CYCLES, BILL_CATEGORIES, BillingCycle } from './subscription.schema';

export class CreateSubscriptionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  amount: number;

  @IsIn(BILLING_CYCLES)
  cycle: BillingCycle;

  @IsIn(BILL_CATEGORIES)
  category: string;

  @IsDateString()
  nextDueDate: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(30)
  reminderDaysBefore?: number;

  @IsOptional()
  @IsBoolean()
  autopay?: boolean;
}

export class UpdateSubscriptionDto extends PartialType(CreateSubscriptionDto) {}
