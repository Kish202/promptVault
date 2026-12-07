import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, isValidObjectId } from 'mongoose';
import { AuthUser } from '../auth/auth.guard';
import { formatINR, toPaise } from '../common/money';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { UsersService } from '../users/users.service';
import { LedgerExpense, LedgerSettlement, netBalances, pairwiseDebts, simplifyDebts } from './balances';
import { CreateExpenseDto, CreateGroupDto, CreateSettlementDto } from './groups.dto';
import { Expense, ExpenseDocument } from './schemas/expense.schema';
import { Group, GroupDocument } from './schemas/group.schema';
import { Settlement, SettlementDocument } from './schemas/settlement.schema';
import { splitAmount } from './split';

const MEMBER_FIELDS = 'name email avatarColor';

interface Member {
  _id: Types.ObjectId;
  name: string;
  email: string;
  avatarColor: string;
}

const idOf = (value: Types.ObjectId | { _id: Types.ObjectId }) =>
  ('_id' in value ? value._id : value).toString();

@Injectable()
export class GroupsService {
  constructor(
    @InjectModel(Group.name) private groupModel: Model<GroupDocument>,
    @InjectModel(Expense.name) private expenseModel: Model<ExpenseDocument>,
    @InjectModel(Settlement.name) private settlementModel: Model<SettlementDocument>,
    private users: UsersService,
    private notifications: NotificationsService,
    private realtime: RealtimeGateway,
  ) {}

  async create(user: AuthUser, dto: CreateGroupDto) {
    const emails = (dto.memberEmails ?? []).map((e) => e.toLowerCase().trim());
    const found = emails.length ? await this.users.findByEmails(emails) : [];
    const memberIds = [...new Set([user.id, ...found.map((u) => u._id.toString())])];

    const group = await this.groupModel.create({
      name: dto.name.trim(),
      emoji: dto.emoji || '👥',
      members: memberIds,
      createdBy: user.id,
    });

    await this.notifications.notify(
      memberIds.filter((id) => id !== user.id),
      { type: 'group_added', title: `${user.name} added you to ${group.name}`, link: `/groups/${group.id}` },
    );
    this.emitChange(memberIds, group.id);

    return {
      group: await this.findForMember(group.id, user.id),
      notFound: emails.filter((e) => !found.some((u) => u.email === e)),
    };
  }

  async findForMember(groupId: string, userId: string) {
    if (!isValidObjectId(groupId)) throw new NotFoundException('Group not found');
    const group = await this.groupModel.findById(groupId).populate<{ members: Member[] }>('members', MEMBER_FIELDS).lean();
    if (!group) throw new NotFoundException('Group not found');
    if (!group.members.some((m) => m._id.toString() === userId)) {
      throw new ForbiddenException('You are not a member of this group');
    }
    return group;
  }

  async listForUser(userId: string) {
    const groups = await this.groupModel
      .find({ members: userId })
      .populate<{ members: Member[] }>('members', MEMBER_FIELDS)
      .sort({ createdAt: -1 })
      .lean();

    return Promise.all(
      groups.map(async (group) => {
        const { net, expenses } = await this.ledger(group._id, group.members.map(idOf));
        return {
          ...group,
          myBalance: net[userId] ?? 0,
          totalSpent: expenses.reduce((sum, e) => sum + e.amount, 0),
          expenseCount: expenses.length,
        };
      }),
    );
  }

  async addMember(groupId: string, user: AuthUser, email: string) {
    const group = await this.findForMember(groupId, user.id);
    const [found] = await this.users.findByEmails([email]);
    if (!found) throw new NotFoundException(`No FairShare account found for ${email}`);
    if (group.members.some((m) => m._id.toString() === found._id.toString())) {
      throw new BadRequestException(`${found.name} is already in this group`);
    }

    await this.groupModel.updateOne({ _id: groupId }, { $addToSet: { members: found._id } });
    await this.notifications.notify([found._id.toString()], {
      type: 'group_added',
      title: `${user.name} added you to ${group.name}`,
      link: `/groups/${groupId}`,
    });
    this.emitChange([...group.members.map(idOf), found._id.toString()], groupId);
    return this.findForMember(groupId, user.id);
  }

  async activity(groupId: string, userId: string) {
    await this.findForMember(groupId, userId);
    const [expenses, settlements] = await Promise.all([
      this.expenseModel
        .find({ group: groupId })
        .sort({ date: -1, createdAt: -1 })
        .populate('paidBy', MEMBER_FIELDS)
        .populate('shares.user', MEMBER_FIELDS)
        .lean(),
      this.settlementModel
        .find({ group: groupId })
        .sort({ date: -1 })
        .populate('from', MEMBER_FIELDS)
        .populate('to', MEMBER_FIELDS)
        .lean(),
    ]);
    return { expenses, settlements };
  }

  async addExpense(groupId: string, user: AuthUser, dto: CreateExpenseDto) {
    const group = await this.findForMember(groupId, user.id);
    const memberIds = group.members.map(idOf);

    const participantIds = dto.shares.map((s) => s.user);
    if (new Set(participantIds).size !== participantIds.length) {
      throw new BadRequestException('Each person can only appear once in a split');
    }
    if (![dto.paidBy, ...participantIds].every((id) => memberIds.includes(id))) {
      throw new BadRequestException('The payer and everyone in the split must be members of this group');
    }

    const amount = toPaise(dto.amount);
    const shares = splitAmount(amount, dto.splitType, dto.shares);

    const expense = await this.expenseModel.create({
      group: groupId,
      description: dto.description.trim(),
      amount,
      paidBy: dto.paidBy,
      category: dto.category,
      splitType: dto.splitType,
      shares,
      date: dto.date ? new Date(dto.date) : new Date(),
      createdBy: user.id,
    });

    await Promise.all(
      shares
        .filter((s) => s.user !== user.id && s.amount > 0)
        .map((s) =>
          this.notifications.notify([s.user], {
            type: 'expense_added',
            title: `${user.name} added "${expense.description}"`,
            body: `${group.name} · your share ${formatINR(s.amount)}`,
            link: `/groups/${groupId}`,
          }),
        ),
    );
    this.emitChange(memberIds, groupId);
    return expense;
  }

  async deleteExpense(groupId: string, expenseId: string, userId: string) {
    const group = await this.findForMember(groupId, userId);
    if (!isValidObjectId(expenseId)) throw new NotFoundException('Expense not found');
    const result = await this.expenseModel.deleteOne({ _id: expenseId, group: groupId });
    if (!result.deletedCount) throw new NotFoundException('Expense not found');
    this.emitChange(group.members.map(idOf), groupId);
    return { deleted: true };
  }

  async settle(groupId: string, user: AuthUser, dto: CreateSettlementDto) {
    const group = await this.findForMember(groupId, user.id);
    const byId = new Map(group.members.map((m) => [m._id.toString(), m]));
    const from = byId.get(dto.from);
    const to = byId.get(dto.to);
    if (!from || !to) throw new BadRequestException('Both people must be members of this group');
    if (dto.from === dto.to) throw new BadRequestException('Someone cannot pay themselves');

    const amount = toPaise(dto.amount);
    await this.settlementModel.create({
      group: groupId,
      from: dto.from,
      to: dto.to,
      amount,
      note: dto.note ?? '',
      createdBy: user.id,
    });

    await this.notifications.notify(
      [dto.from, dto.to].filter((id) => id !== user.id),
      {
        type: 'settlement',
        title: `${from.name} paid ${to.name} ${formatINR(amount)}`,
        body: group.name,
        link: `/groups/${groupId}`,
      },
    );
    this.emitChange([...byId.keys()], groupId);
    return { ok: true };
  }

  async balances(groupId: string, userId: string) {
    const group = await this.findForMember(groupId, userId);
    const { net, expenses, ledgerExpenses, ledgerSettlements } = await this.ledger(group._id, group.members.map(idOf));

    const simplified = simplifyDebts(net);
    const direct = pairwiseDebts(ledgerExpenses, ledgerSettlements);
    const byCategory = new Map<string, number>();
    for (const e of expenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);

    return {
      members: group.members.map((m) => ({ ...m, net: net[m._id.toString()] ?? 0 })),
      simplified,
      direct,
      paymentsSaved: Math.max(direct.length - simplified.length, 0),
      totalSpent: expenses.reduce((sum, e) => sum + e.amount, 0),
      byCategory: [...byCategory].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
    };
  }

  /** Cross-group totals and spending trends for one person (their own share, not what they paid). */
  async summaryForUser(userId: string) {
    const groups = await this.groupModel.find({ members: userId }).lean();
    let owe = 0;
    let owed = 0;
    for (const group of groups) {
      const { net } = await this.ledger(group._id, group.members.map(idOf));
      const mine = net[userId] ?? 0;
      if (mine < 0) owe += -mine;
      else owed += mine;
    }

    const myExpenses = await this.expenseModel
      .find({ group: { $in: groups.map((g) => g._id) }, 'shares.user': userId })
      .sort({ date: -1 })
      .populate('paidBy', MEMBER_FIELDS)
      .populate('group', 'name emoji')
      .lean();

    const shareOf = (e: (typeof myExpenses)[number]) =>
      e.shares.find((s) => s.user.toString() === userId)?.amount ?? 0;

    const byCategory = new Map<string, number>();
    const months = new Map<string, number>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, 0);
    }
    for (const e of myExpenses) {
      const share = shareOf(e);
      byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + share);
      const d = new Date(e.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (months.has(key)) months.set(key, months.get(key)! + share);
    }

    return {
      owe,
      owed,
      groupCount: groups.length,
      byCategory: [...byCategory].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
      monthly: [...months].map(([month, amount]) => ({ month, amount })),
      recent: myExpenses.slice(0, 6).map((e) => ({ ...e, myShare: shareOf(e) })),
    };
  }

  private async ledger(groupId: Types.ObjectId, memberIds: string[]) {
    const [expenses, settlements] = await Promise.all([
      this.expenseModel.find({ group: groupId }).lean(),
      this.settlementModel.find({ group: groupId }).lean(),
    ]);
    const ledgerExpenses: LedgerExpense[] = expenses.map((e) => ({
      paidBy: e.paidBy.toString(),
      amount: e.amount,
      shares: e.shares.map((s) => ({ user: s.user.toString(), amount: s.amount })),
    }));
    const ledgerSettlements: LedgerSettlement[] = settlements.map((s) => ({
      from: s.from.toString(),
      to: s.to.toString(),
      amount: s.amount,
    }));
    return {
      expenses,
      ledgerExpenses,
      ledgerSettlements,
      net: netBalances(memberIds, ledgerExpenses, ledgerSettlements),
    };
  }

  private emitChange(memberIds: string[], groupId: string) {
    this.realtime.emitToUsers(memberIds, 'group:changed', { groupId });
  }
}
