import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard, AuthUser, CurrentUser } from '../auth/auth.guard';
import { GroupsService } from '../groups/groups.service';
import { LoansService } from '../loans/loans.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';

@UseGuards(AuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(
    private groups: GroupsService,
    private subscriptions: SubscriptionsService,
    private loans: LoansService,
  ) {}

  @Get()
  async get(@CurrentUser() user: AuthUser) {
    const [money, bills, loans] = await Promise.all([
      this.groups.summaryForUser(user.id),
      this.subscriptions.insights(user.id),
      this.loans.summaryForUser(user.id),
    ]);
    return { money, bills, loans };
  }
}
