import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, AuthUser, CurrentUser } from '../auth/auth.guard';
import { CreateLoanDto, RepayLoanDto } from './loans.dto';
import { LoansService } from './loans.service';

@UseGuards(AuthGuard)
@Controller('loans')
export class LoansController {
  constructor(private loans: LoansService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.loans.list(user.id);
  }

  @Get('summary')
  summary(@CurrentUser() user: AuthUser) {
    return this.loans.summaryForUser(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateLoanDto) {
    return this.loans.create(user, dto);
  }

  @Post(':id/repay')
  repay(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: RepayLoanDto) {
    return this.loans.repay(user, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.loans.remove(user, id);
  }
}
