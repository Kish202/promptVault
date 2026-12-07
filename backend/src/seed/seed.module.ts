import { Module } from '@nestjs/common';
import { GroupsModule } from '../groups/groups.module';
import { LoansModule } from '../loans/loans.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { UsersModule } from '../users/users.module';
import { SeedService } from './seed.service';

@Module({
  imports: [UsersModule, GroupsModule, SubscriptionsModule, LoansModule],
  providers: [SeedService],
})
export class SeedModule {}
