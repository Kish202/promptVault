import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, AuthUser, CurrentUser } from '../auth/auth.guard';
import { BILLING_CYCLES, BILL_CATEGORIES } from './subscription.schema';
import { CreateSubscriptionDto, UpdateSubscriptionDto } from './subscriptions.dto';
import { SubscriptionsService } from './subscriptions.service';

@UseGuards(AuthGuard)
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private subscriptions: SubscriptionsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.subscriptions.list(user.id);
  }

  @Get('insights')
  insights(@CurrentUser() user: AuthUser) {
    return this.subscriptions.insights(user.id);
  }

  @Get('meta')
  meta() {
    return { cycles: BILLING_CYCLES, categories: BILL_CATEGORIES };
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateSubscriptionDto) {
    const sub = await this.subscriptions.create(user.id, dto);
    await this.subscriptions.runReminders();
    return sub;
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateSubscriptionDto) {
    return this.subscriptions.update(user.id, id, dto);
  }

  @Post(':id/pay')
  pay(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.subscriptions.markPaid(user.id, id);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.subscriptions.remove(user.id, id);
  }
}
