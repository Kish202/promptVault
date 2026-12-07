import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEmail,
  IsIn,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { EXPENSE_CATEGORIES, SPLIT_TYPES, SplitType } from './schemas/expense.schema';

export class CreateGroupDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  emoji?: string;

  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true })
  memberEmails?: string[];
}

export class AddMemberDto {
  @IsEmail()
  email: string;
}

export class ShareInputDto {
  @IsMongoId()
  user: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  value?: number;
}

export class CreateExpenseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  description: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount: number;

  @IsMongoId()
  paidBy: string;

  @IsIn(EXPENSE_CATEGORIES)
  category: string;

  @IsIn(SPLIT_TYPES)
  splitType: SplitType;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ShareInputDto)
  shares: ShareInputDto[];

  @IsOptional()
  @IsDateString()
  date?: string;
}

export class CreateSettlementDto {
  @IsMongoId()
  from: string;

  @IsMongoId()
  to: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  note?: string;
}
