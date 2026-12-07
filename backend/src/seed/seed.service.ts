import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model, Types } from 'mongoose';
import { toPaise } from '../common/money';
import { Expense, ExpenseDocument, SplitType } from '../groups/schemas/expense.schema';
import { Group, GroupDocument } from '../groups/schemas/group.schema';
import { Settlement, SettlementDocument } from '../groups/schemas/settlement.schema';
import { splitAmount } from '../groups/split';
import { Loan, LoanDocument } from '../loans/loan.schema';
import { LoansService } from '../loans/loans.service';
import { Subscription, SubscriptionDocument } from '../subscriptions/subscription.schema';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { User, UserDocument } from '../users/user.schema';

export const DEMO_PASSWORD = 'demo1234';

const DEMO_USERS = [
  { key: 'aarav', name: 'Aarav Sharma', email: 'aarav@demo.com', avatarColor: '#10b981' },
  { key: 'priya', name: 'Priya Nair', email: 'priya@demo.com', avatarColor: '#6366f1' },
  { key: 'rohan', name: 'Rohan Mehta', email: 'rohan@demo.com', avatarColor: '#f59e0b' },
  { key: 'meera', name: 'Meera Iyer', email: 'meera@demo.com', avatarColor: '#ec4899' },
] as const;
type Person = (typeof DEMO_USERS)[number]['key'];

const daysFromNow = (days: number) => {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
};

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Group.name) private groupModel: Model<GroupDocument>,
    @InjectModel(Expense.name) private expenseModel: Model<ExpenseDocument>,
    @InjectModel(Settlement.name) private settlementModel: Model<SettlementDocument>,
    @InjectModel(Subscription.name) private subscriptionModel: Model<SubscriptionDocument>,
    @InjectModel(Loan.name) private loanModel: Model<LoanDocument>,
    private subscriptions: SubscriptionsService,
    private loans: LoansService,
  ) {}

  async onApplicationBootstrap() {
    if (process.env.SEED_DEMO !== 'false') {
      if (!(await this.userModel.exists({ email: DEMO_USERS[0].email }))) {
        await this.seed();
        this.logger.log(`Demo data created. Log in as aarav@demo.com / ${DEMO_PASSWORD}`);
      } else if ((await this.loanModel.countDocuments()) === 0) {
        const ids = await this.demoIds();
        if (ids) {
          await this.seedLoans(ids);
          this.logger.log('Demo lent-and-borrowed records added');
        }
      }
    }
    await this.subscriptions.runReminders();
    await this.loans.runReminders();
  }

  private async seed() {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    const created = await this.userModel.insertMany(DEMO_USERS.map(({ key, ...u }) => ({ ...u, passwordHash })));
    const id = Object.fromEntries(DEMO_USERS.map((u, i) => [u.key, created[i]._id])) as Record<Person, Types.ObjectId>;

    const trip = await this.groupModel.create({
      name: 'Goa Trip',
      emoji: '🏖️',
      members: [id.aarav, id.priya, id.rohan, id.meera],
      createdBy: id.aarav,
    });
    const flat = await this.groupModel.create({
      name: 'Flat 302',
      emoji: '🏠',
      members: [id.aarav, id.priya, id.rohan],
      createdBy: id.priya,
    });

    const expense = (
      group: GroupDocument,
      description: string,
      rupees: number,
      paidBy: Person,
      category: string,
      daysAgo: number,
      split: { type: SplitType; shares: [Person, number?][] },
    ) => {
      const amount = toPaise(rupees);
      return {
        group: group._id,
        description,
        amount,
        paidBy: id[paidBy],
        category,
        splitType: split.type,
        shares: splitAmount(
          amount,
          split.type,
          split.shares.map(([p, value]) => ({ user: id[p].toString(), value })),
        ),
        date: daysFromNow(-daysAgo),
        createdBy: id[paidBy],
      };
    };
    const everyone: [Person][] = [['aarav'], ['priya'], ['rohan'], ['meera']];
    const flatmates: [Person][] = [['aarav'], ['priya'], ['rohan']];

    await this.expenseModel.insertMany([
      expense(trip, 'Flight tickets', 24000, 'aarav', 'Travel', 40, { type: 'equal', shares: everyone }),
      expense(trip, 'Beach villa (3 nights)', 18000, 'priya', 'Stay', 38, { type: 'equal', shares: everyone }),
      expense(trip, 'Groceries & snacks', 1850, 'meera', 'Groceries', 38, { type: 'equal', shares: everyone }),
      expense(trip, 'Seafood dinner at Baga', 4200, 'rohan', 'Food', 37, { type: 'equal', shares: everyone }),
      expense(trip, 'Scooter rentals', 2400, 'meera', 'Travel', 37, {
        type: 'exact',
        shares: [['aarav', 600], ['priya', 600], ['rohan', 1200]],
      }),
      expense(trip, 'Parasailing', 6000, 'aarav', 'Entertainment', 36, {
        type: 'equal',
        shares: [['aarav'], ['rohan'], ['meera']],
      }),
      expense(trip, 'Club entry', 3600, 'priya', 'Entertainment', 36, {
        type: 'percent',
        shares: [['aarav', 25], ['priya', 25], ['rohan', 30], ['meera', 20]],
      }),

      ...([
        [125, 'aarav'],
        [95, 'priya'],
        [65, 'rohan'],
        [35, 'aarav'],
        [4, 'priya'],
      ] as [number, Person][]).map(([daysAgo, payer]) =>
        expense(flat, `Rent — ${daysFromNow(-daysAgo).toLocaleString('en-IN', { month: 'long' })}`, 36000, payer, 'Rent', daysAgo, {
          type: 'equal',
          shares: flatmates,
        }),
      ),
      expense(flat, 'Electricity bill', 2780, 'rohan', 'Utilities', 70, { type: 'equal', shares: flatmates }),
      expense(flat, 'Electricity bill', 3150, 'priya', 'Utilities', 10, { type: 'equal', shares: flatmates }),
      expense(flat, 'Big Basket order', 3920, 'aarav', 'Groceries', 45, { type: 'equal', shares: flatmates }),
      expense(flat, 'Big Basket order', 4560, 'rohan', 'Groceries', 3, { type: 'equal', shares: flatmates }),
      expense(flat, 'Broadband', 1179, 'aarav', 'Utilities', 8, { type: 'equal', shares: flatmates }),
      expense(flat, 'Friday pizza night', 1440, 'priya', 'Food', 2, { type: 'equal', shares: flatmates }),
    ]);

    await this.settlementModel.create({
      group: trip._id,
      from: id.rohan,
      to: id.aarav,
      amount: toPaise(3000),
      note: 'UPI',
      date: daysFromNow(-30),
      createdBy: id.rohan,
    });

    const bill = (
      user: Person,
      name: string,
      rupees: number,
      cycle: string,
      category: string,
      dueInDays: number,
      extra: { autopay?: boolean; reminderDaysBefore?: number } = {},
    ) => ({
      user: id[user],
      name,
      amount: toPaise(rupees),
      cycle,
      category,
      nextDueDate: daysFromNow(dueInDays),
      reminderDaysBefore: extra.reminderDaysBefore ?? 3,
      autopay: extra.autopay ?? false,
    });

    await this.subscriptionModel.insertMany([
      bill('aarav', 'Netflix Premium', 649, 'monthly', 'Streaming', 2),
      bill('aarav', 'Spotify Premium', 119, 'monthly', 'Streaming', 12, { autopay: true }),
      bill('aarav', 'Airtel Postpaid', 599, 'monthly', 'Phone & Internet', 1),
      bill('aarav', 'Cult.fit membership', 1499, 'monthly', 'Fitness', -2),
      bill('aarav', 'Term life insurance', 14500, 'yearly', 'Insurance', 6, { reminderDaysBefore: 7 }),
      bill('aarav', 'Amazon Prime', 1499, 'yearly', 'Streaming', 45, { autopay: true }),
      bill('aarav', 'Adobe Creative Cloud', 1675, 'monthly', 'Software', 20, { autopay: true }),
      bill('aarav', 'Coursera Plus', 3999, 'quarterly', 'Education', 27),
      bill('aarav', 'Car insurance', 9800, 'yearly', 'Insurance', 75, { reminderDaysBefore: 14 }),
      bill('priya', 'Disney+ Hotstar', 299, 'monthly', 'Streaming', 5),
      bill('priya', 'Jio Postpaid', 399, 'monthly', 'Phone & Internet', 3),
      bill('priya', 'Yoga classes', 800, 'weekly', 'Fitness', 1),
    ]);

    await this.seedLoans(id);
  }

  private async demoIds() {
    const users = await this.userModel.find({ email: { $in: DEMO_USERS.map((u) => u.email) } }).lean();
    if (users.length !== DEMO_USERS.length) return null;
    const byEmail = Object.fromEntries(users.map((u) => [u.email, u._id]));
    return Object.fromEntries(DEMO_USERS.map((u) => [u.key, byEmail[u.email]])) as Record<Person, Types.ObjectId>;
  }

  /** One-to-one IOUs, separate from group splits. Some are with FairShare users, some with people off the app. */
  private async seedLoans(id: Record<Person, Types.ObjectId>) {
    const loan = (
      owner: Person,
      side: 'lent' | 'borrowed',
      person: Person | string,
      rupees: number,
      daysAgo: number,
      extra: { dueInDays?: number; note?: string; repaid?: number } = {},
    ) => {
      const amount = toPaise(rupees);
      const repaid = extra.repaid ? toPaise(extra.repaid) : 0;
      const linkedKey = DEMO_USERS.find((u) => u.key === person)?.key;
      const linked = linkedKey ? id[linkedKey] : null;
      const personName = linkedKey ? DEMO_USERS.find((u) => u.key === linkedKey)!.name : String(person);
      return {
        owner: id[owner],
        side,
        personName,
        personUser: linked,
        amount,
        remaining: amount - repaid,
        note: extra.note ?? '',
        date: daysFromNow(-daysAgo),
        dueDate: extra.dueInDays != null ? daysFromNow(extra.dueInDays) : null,
        status: repaid >= amount ? 'settled' : 'open',
        repayments: repaid
          ? [{ amount: repaid, date: daysFromNow(-Math.max(daysAgo - 4, 1)), note: 'UPI', recordedBy: linked ?? id[owner] }]
          : [],
      };
    };

    await this.loanModel.insertMany([
      loan('aarav', 'lent', 'priya', 5000, 10, { dueInDays: 5, note: 'Emergency cash until salary' }),
      loan('aarav', 'lent', 'rohan', 12000, 20, { dueInDays: 12, note: 'Bike repair', repaid: 2000 }),
      loan('aarav', 'borrowed', 'meera', 2500, 4, { dueInDays: 8, note: 'Concert tickets' }),
      loan('aarav', 'lent', 'Dad', 8000, 15, { dueInDays: 20, note: 'Home deposit help' }),
      loan('aarav', 'borrowed', 'Ananya', 1500, 8, { dueInDays: -1, note: 'Weekend lunch' }),
      loan('aarav', 'lent', 'Vikram', 3500, 18, { dueInDays: 3, note: 'Office trip float' }),
      loan('aarav', 'borrowed', 'priya', 700, 25, { dueInDays: -12, note: 'Movie night', repaid: 700 }),
      loan('aarav', 'lent', 'Sister', 4500, 40, { dueInDays: -6, note: 'Semester books' }),
      loan('aarav', 'borrowed', 'Kabir', 2200, 6, { dueInDays: 14, note: 'Weekend Goa contrib' }),
      loan('priya', 'lent', 'rohan', 2000, 2, { dueInDays: 6, note: 'Cab to the airport' }),
    ]);
  }
}
