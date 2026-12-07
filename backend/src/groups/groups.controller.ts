import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, AuthUser, CurrentUser } from '../auth/auth.guard';
import { AddMemberDto, CreateExpenseDto, CreateGroupDto, CreateSettlementDto } from './groups.dto';
import { GroupsService } from './groups.service';
import { EXPENSE_CATEGORIES } from './schemas/expense.schema';

@UseGuards(AuthGuard)
@Controller('groups')
export class GroupsController {
  constructor(private groups: GroupsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.groups.listForUser(user.id);
  }

  @Get('categories')
  categories() {
    return EXPENSE_CATEGORIES;
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateGroupDto) {
    return this.groups.create(user, dto);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.groups.findForMember(id, user.id);
  }

  @Post(':id/members')
  addMember(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: AddMemberDto) {
    return this.groups.addMember(id, user, dto.email);
  }

  @Get(':id/activity')
  activity(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.groups.activity(id, user.id);
  }

  @Post(':id/expenses')
  addExpense(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CreateExpenseDto) {
    return this.groups.addExpense(id, user, dto);
  }

  @Delete(':id/expenses/:expenseId')
  deleteExpense(@CurrentUser() user: AuthUser, @Param('id') id: string, @Param('expenseId') expenseId: string) {
    return this.groups.deleteExpense(id, expenseId, user.id);
  }

  @Post(':id/settlements')
  settle(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CreateSettlementDto) {
    return this.groups.settle(id, user, dto);
  }

  @Get(':id/balances')
  balances(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.groups.balances(id, user.id);
  }
}
