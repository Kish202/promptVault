import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model, isValidObjectId } from 'mongoose';
import { formatINR, toPaise } from '../common/money';
import { NotificationsService } from '../notifications/notifications.service';
import { advanceDueDate, daysUntil, dueStatus, monthlyCost, occurrencesWithin } from './billing';
import { BillingCycle, Subscription, SubscriptionDocument } from './subscription.schema';
import { CreateSubscriptionDto, UpdateSubscriptionDto } from './subscriptions.dto';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    @InjectModel(Subscription.name) private model: Model<SubscriptionDocument>,
    private notifications: NotificationsService,
  ) {}

  async list(userId: string) {
    const subs = await this.model.find({ user: userId }).sort({ nextDueDate: 1 }).lean();
    return subs.map((s) => ({
      ...s,
      daysLeft: daysUntil(s.nextDueDate),
      status: dueStatus(s.nextDueDate),
      monthlyCost: monthlyCost(s.amount, s.cycle as BillingCycle),
    }));
  }

  create(userId: string, dto: CreateSubscriptionDto) {
    return this.model.create({
      ...dto,
      user: userId,
      amount: toPaise(dto.amount),
      nextDueDate: new Date(dto.nextDueDate),
    });
  }

  async update(userId: string, id: string, dto: UpdateSubscriptionDto) {
    const update: Record<string, unknown> = { ...dto };
    if (dto.amount !== undefined) update.amount = toPaise(dto.amount);
    if (dto.nextDueDate !== undefined) {
      update.nextDueDate = new Date(dto.nextDueDate);
      update.lastRemindedFor = null;
    }
    const sub = isValidObjectId(id)
      ? await this.model.findOneAndUpdate({ _id: id, user: userId }, update, { new: true }).lean()
      : null;
    if (!sub) throw new NotFoundException('Bill not found');
    await this.runReminders();
    return sub;
  }

  async remove(userId: string, id: string) {
    const result = isValidObjectId(id) ? await this.model.deleteOne({ _id: id, user: userId }) : null;
    if (!result?.deletedCount) throw new NotFoundException('Bill not found');
    return { deleted: true };
  }

  async markPaid(userId: string, id: string) {
    const sub = isValidObjectId(id) ? await this.model.findOne({ _id: id, user: userId }) : null;
    if (!sub) throw new NotFoundException('Bill not found');
    sub.paymentHistory.push({ date: new Date(), amount: sub.amount });
    sub.nextDueDate = advanceDueDate(sub.nextDueDate, sub.cycle as BillingCycle);
    sub.lastRemindedFor = null;
    await sub.save();
    return sub.toObject();
  }

  async insights(userId: string) {
    const subs = await this.list(userId);
    const monthlyTotal = subs.reduce((sum, s) => sum + s.monthlyCost, 0);

    const byCategory = new Map<string, number>();
    for (const s of subs) byCategory.set(s.category, (byCategory.get(s.category) ?? 0) + s.monthlyCost);

    const next30 = subs
      .flatMap((s) =>
        occurrencesWithin(s.nextDueDate, s.cycle as BillingCycle, 30).map((date) => ({
          _id: s._id,
          name: s.name,
          amount: s.amount,
          category: s.category,
          autopay: s.autopay,
          date,
          daysLeft: daysUntil(date),
        })),
      )
      .sort((a, b) => a.date.getTime() - b.date.getTime());

    const overdue = subs.filter((s) => s.status === 'overdue');
    const dueThisWeek = subs.filter((s) => s.status === 'due_soon');
    const biggest = [...subs].sort((a, b) => b.monthlyCost - a.monthlyCost)[0];

    return {
      count: subs.length,
      monthlyTotal,
      yearlyTotal: monthlyTotal * 12,
      byCategory: [...byCategory].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
      overdue: { count: overdue.length, amount: overdue.reduce((sum, s) => sum + s.amount, 0) },
      dueThisWeek: { count: dueThisWeek.length, amount: dueThisWeek.reduce((sum, s) => sum + s.amount, 0) },
      next30,
      next30Total: next30.reduce((sum, o) => sum + o.amount, 0),
      biggest: biggest
        ? { name: biggest.name, monthlyCost: biggest.monthlyCost, share: monthlyTotal ? biggest.monthlyCost / monthlyTotal : 0 }
        : null,
    };
  }

  /** Sends one reminder per due date, as soon as a bill enters its reminder window (or is overdue). */
  @Cron(CronExpression.EVERY_HOUR)
  async runReminders() {
    const horizon = new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);
    const subs = await this.model.find({ nextDueDate: { $lte: horizon } }).lean();
    let sent = 0;

    for (const sub of subs) {
      const days = daysUntil(sub.nextDueDate);
      if (days > sub.reminderDaysBefore) continue;
      if (sub.lastRemindedFor && new Date(sub.lastRemindedFor).getTime() === new Date(sub.nextDueDate).getTime()) continue;

      const overdue = days < 0;
      const title = overdue
        ? `${sub.name} is overdue by ${plural(-days, 'day')}`
        : days === 0
          ? `${sub.name} is due today`
          : `${sub.name} is due in ${plural(days, 'day')}`;

      await this.notifications.notify([sub.user.toString()], {
        type: overdue ? 'bill_overdue' : 'bill_due',
        title,
        body: `${formatINR(sub.amount)} · ${sub.autopay ? 'autopay is on' : 'pay manually'}`,
        link: '/bills',
      });
      await this.model.updateOne({ _id: sub._id }, { lastRemindedFor: sub.nextDueDate });
      sent++;
    }

    if (sent) this.logger.log(`Sent ${sent} bill reminder(s)`);
    return sent;
  }
}
