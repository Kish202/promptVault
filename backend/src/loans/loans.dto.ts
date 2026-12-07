import { IsDateString, IsEmail, IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { LOAN_SIDES, LoanSide } from './loan.schema';

export class CreateLoanDto {
  @IsIn(LOAN_SIDES)
  side: LoanSide;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  personName: string;

  @IsOptional()
  @IsEmail()
  personEmail?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  note?: string;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;
}

export class RepayLoanDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  note?: string;
}
