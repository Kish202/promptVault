import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, isValidObjectId } from 'mongoose';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { AppNotification, AppNotificationDocument, NotificationType } from './notification.schema';

export interface NotificationInput {
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(AppNotification.name) private model: Model<AppNotificationDocument>,
    private realtime: RealtimeGateway,
  ) {}

  async notify(userIds: string[], input: NotificationInput) {
    if (!userIds.length) return;
    const docs = await this.model.insertMany(userIds.map((user) => ({ ...input, user })));
    for (const doc of docs) {
      this.realtime.emitToUsers([doc.user.toString()], 'notification', doc.toObject());
    }
  }

  async list(userId: string) {
    const [items, unread] = await Promise.all([
      this.model.find({ user: userId }).sort({ createdAt: -1 }).limit(30).lean(),
      this.model.countDocuments({ user: userId, read: false }),
    ]);
    return { items, unread };
  }

  async markRead(userId: string, id: string) {
    if (isValidObjectId(id)) await this.model.updateOne({ _id: id, user: userId }, { read: true });
    return { ok: true };
  }

  async markAllRead(userId: string) {
    await this.model.updateMany({ user: userId, read: false }, { read: true });
    return { ok: true };
  }
}
