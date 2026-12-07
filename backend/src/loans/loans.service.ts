import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model, Types, isValidObjectId } from 'mongoose';
import { AuthUser } from '../auth/auth.guard';
import { formatINR, toPaise } from '../common/money';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { daysUntil } from '../subscriptions/billing';
import { UsersService } from '../users/users.service';
import { Loan, LoanDocument, LoanSide } from './loan.schema';
import { CreateLoanDto, RepayLoanDto } from './loans.dto';
import { applyRepayment } from './repay';

const PERSON_FIELDS = 'name email avatarColor';
const OUTSIDE_COLORS = ['#6366f1', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6', '#ef4444', '#14b8a6', '#64748b'];

const colorFor = (name: string) => {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return OUTSIDE_COLORS[hash % OUTSIDE_COLORS.length];
};

const idOf = (value: Types.ObjectId | { _id: Types.ObjectId } | null | undefined) => {
  if (!value) return null;
  return ('_id' in value ? value._id : value).toString();
};

@Injectable()
export class LoansService {
  private readonly logger = new Logger(LoansService.name);

  constructor(
    @InjectModel(Loan.name) private model: Model<LoanDocument>,
    private users: UsersService,
    private notifications: NotificationsService,
    private realtime: RealtimeGateway,
  ) {}

  async list(userId: string) {
    const loans = await this.involved(userId);
    return loans.map((loan) => this.view(loan, userId));
  }

  async create(user: AuthUser, dto: CreateLoanDto) {
    const amount = toPaise(dto.amount);
    let personUser: Types.ObjectId | null = null;
    let personName = dto.personName.trim();

    if (dto.personEmail) {
      const [found] = await this.users.findByEmails([dto.personEmail]);
      if (!found) throw new BadRequestException('Nobody on FairShare has that email. Leave it blank to track them by name.');
      if (found._id.toString() === user.id) throw new BadRequestException('You cannot record a loan with yourself');
      personUser = found._id;
      personName = found.name;
    }

    const loan = await this.model.create({
      owner: user.id,
      side: dto.side,
      personName,
      personUser,
      amount,
      remaining: amount,
      note: dto.note?.trim() ?? '',
      date: dto.date ? new Date(dto.date) : new Date(),
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      status: 'open',
    });

    if (personUser) {
      const theyBorrowed = dto.side === 'lent';
      await this.notifications.notify([personUser.toString()], {
        type: 'loan_added',
        title: theyBorrowed
          ? `${user.name.split(' ')[0]} recorded that you borrowed ${formatINR(amount)}`
          : `${user.name.split(' ')[0]} recorded that they borrowed ${formatINR(amount)} from you`,
        body: dto.note?.trim() || 'Open Lent & borrowed to see the details',
        link: '/loans',
      });
    }
    this.emitChange(this.partyIds(loan));
    return this.view(await this.loadOrThrow(loan._id.toString()), user.id);
  }

  async repay(user: AuthUser, id: string, dto: RepayLoanDto) {
    const loan = await this.requireInvolved(id, user.id);
    if (loan.status === 'settled') throw new BadRequestException('This one is already settled');

    const amount = toPaise(dto.amount);
    let next: ReturnType<typeof applyRepayment>;
    try {
      next = applyRepayment(loan.remaining, amount);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    loan.repayments.push({
      amount,
      date: new Date(),
      note: dto.note?.trim() ?? '',
      recordedBy: new Types.ObjectId(user.id),
    });
    loan.remaining = next.remaining;
    loan.status = next.settled ? 'settled' : 'open';
    await loan.save();

    const others = this.partyIds(loan).filter((id) => id !== user.id);
    if (others.length) {
      await this.notifications.notify(others, {
        type: 'loan_repaid',
        title: next.settled
          ? `${user.name.split(' ')[0]} settled ${formatINR(loan.amount)}`
          : `${user.name.split(' ')[0]} paid back ${formatINR(amount)}`,
        body: next.settled ? 'This IOU is cleared' : `${formatINR(next.remaining)} still outstanding`,
        link: '/loans',
      });
    }
    this.emitChange(this.partyIds(loan));
    return this.view(await this.loadOrThrow(id), user.id);
  }

  async remove(user: AuthUser, id: string) {
    const loan = await this.requireInvolved(id, user.id);
    await this.model.deleteOne({ _id: loan._id });
    this.emitChange(this.partyIds(loan));
    return { deleted: true };
  }

  async summaryForUser(userId: string) {
    const views = (await this.involved(userId)).map((loan) => this.view(loan, userId));
    const open = views.filter((v) => v.status === 'open');
    const lent = open.filter((v) => v.iLent).reduce((sum, v) => sum + v.remaining, 0);
    const borrowed = open.filter((v) => !v.iLent).reduce((sum, v) => sum + v.remaining, 0);
    const overdue = open.filter((v) => v.daysLeft != null && v.daysLeft < 0);

    const byPerson = new Map<
      string,
      { name: string; avatarColor: string; onApp: boolean; lent: number; borrowed: number; count: number }
    >();
    for (const v of open) {
      const key = v.other._id ?? v.other.name.toLowerCase();
      const row = byPerson.get(key) ?? {
        name: v.other.name,
        avatarColor: v.other.avatarColor,
        onApp: Boolean(v.other._id),
        lent: 0,
        borrowed: 0,
        count: 0,
      };
      if (v.iLent) row.lent += v.remaining;
      else row.borrowed += v.remaining;
      row.count += 1;
      byPerson.set(key, row);
    }

    return {
      lent,
      borrowed,
      net: lent - borrowed,
      openCount: open.length,
      overdueCount: overdue.length,
      overdueAmount: overdue.reduce((sum, v) => sum + v.remaining, 0),
      people: [...byPerson.values()]
        .map((p) => ({ ...p, net: p.lent - p.borrowed }))
        .sort((a, b) => Math.abs(b.net) - Math.abs(a.net)),
      recent: views.slice(0, 6),
    };
  }

  /** Reminds both people once per due date, the day before it, on the day, or when it is overdue. */
  @Cron(CronExpression.EVERY_HOUR)
  async runReminders() {
    const open = await this.model.find({ status: 'open', dueDate: { $ne: null } }).lean();
    let sent = 0;

    for (const loan of open) {
      const days = daysUntil(loan.dueDate!);
      if (days > 1) continue;
      if (loan.lastRemindedFor && new Date(loan.lastRemindedFor).getTime() === new Date(loan.dueDate!).getTime()) continue;

      const overdue = days < 0;
      const title = overdue
        ? `${formatINR(loan.remaining)} with ${loan.personName} is overdue`
        : days === 0
          ? `${formatINR(loan.remaining)} with ${loan.personName} is due today`
          : `${formatINR(loan.remaining)} with ${loan.personName} is due tomorrow`;

      await this.notifications.notify(this.partyIds(loan), {
        type: overdue ? 'loan_overdue' : 'loan_due',
        title,
        body: loan.note || (loan.side === 'lent' ? 'They still owe you' : 'You still owe them'),
        link: '/loans',
      });
      await this.model.updateOne({ _id: loan._id }, { lastRemindedFor: loan.dueDate });
      sent++;
    }

    if (sent) this.logger.log(`Sent ${sent} loan reminder(s)`);
    return sent;
  }

  private involved(userId: string) {
    return this.model
      .find({ $or: [{ owner: userId }, { personUser: userId }] })
      .sort({ status: 1, dueDate: 1, date: -1 })
      .populate('owner', PERSON_FIELDS)
      .populate('personUser', PERSON_FIELDS)
      .lean();
  }

  private async loadOrThrow(id: string) {
    const loan = await this.model.findById(id).populate('owner', PERSON_FIELDS).populate('personUser', PERSON_FIELDS).lean();
    if (!loan) throw new NotFoundException('Loan not found');
    return loan;
  }

  private async requireInvolved(id: string, userId: string) {
    if (!isValidObjectId(id)) throw new NotFoundException('Loan not found');
    const loan = await this.model.findById(id);
    if (!loan) throw new NotFoundException('Loan not found');
    if (loan.owner.toString() !== userId && loan.personUser?.toString() !== userId) {
      throw new ForbiddenException('This is not your record');
    }
    return loan;
  }

  private view(loan: { [key: string]: unknown }, userId: string) {
    const owner = loan.owner as { _id: Types.ObjectId; name: string; email: string; avatarColor: string };
    const linked = loan.personUser as { _id: Types.ObjectId; name: string; email: string; avatarColor: string } | null;
    const iAmOwner = idOf(owner) === userId;
    const side = loan.side as LoanSide;
    const iLent = iAmOwner ? side === 'lent' : side === 'borrowed';
    const dueDate = loan.dueDate as Date | null;
    const other = iAmOwner
      ? linked
        ? { _id: linked._id.toString(), name: linked.name, email: linked.email, avatarColor: linked.avatarColor }
        : { _id: null, name: loan.personName as string, email: null, avatarColor: colorFor(loan.personName as string) }
      : { _id: owner._id.toString(), name: owner.name, email: owner.email, avatarColor: owner.avatarColor };

    return {
      _id: (loan._id as Types.ObjectId).toString(),
      iLent,
      other,
      amount: loan.amount as number,
      remaining: loan.remaining as number,
      note: loan.note as string,
      date: loan.date,
      dueDate,
      daysLeft: dueDate ? daysUntil(dueDate) : null,
      status: loan.status,
      repayments: loan.repayments,
      createdAt: loan.createdAt,
    };
  }

  private partyIds(loan: { owner: unknown; personUser?: unknown }) {
    const ids = [idOf(loan.owner as Types.ObjectId | { _id: Types.ObjectId })];
    const other = idOf(loan.personUser as Types.ObjectId | { _id: Types.ObjectId } | null);
    if (other) ids.push(other);
    return ids.filter(Boolean) as string[];
  }

  private emitChange(userIds: string[]) {
    this.realtime.emitToUsers(userIds, 'loan:changed', { at: Date.now() });
  }
}
