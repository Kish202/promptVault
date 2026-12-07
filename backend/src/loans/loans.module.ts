import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsModule } from '../notifications/notifications.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { UsersModule } from '../users/users.module';
import { Loan, LoanSchema } from './loan.schema';
import { LoansController } from './loans.controller';
import { LoansService } from './loans.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Loan.name, schema: LoanSchema }]),
    UsersModule,
    NotificationsModule,
    RealtimeModule,
  ],
  controllers: [LoansController],
  providers: [LoansService],
  exports: [LoansService, MongooseModule],
})
export class LoansModule {}
