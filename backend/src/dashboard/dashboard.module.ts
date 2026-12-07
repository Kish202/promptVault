import { Module } from '@nestjs/common';
import { GroupsModule } from '../groups/groups.module';
import { LoansModule } from '../loans/loans.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { DashboardController } from './dashboard.controller';

@Module({
  imports: [GroupsModule, SubscriptionsModule, LoansModule],
  controllers: [DashboardController],
})
export class DashboardModule {}
