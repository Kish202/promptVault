import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export const NOTIFICATION_TYPES = [
  'bill_due',
  'bill_overdue',
  'expense_added',
  'settlement',
  'group_added',
  'loan_added',
  'loan_repaid',
  'loan_due',
  'loan_overdue',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type AppNotificationDocument = HydratedDocument<AppNotification>;

@Schema({ timestamps: true })
export class AppNotification {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true, index: true })
  user: Types.ObjectId;

  @Prop({ required: true, enum: NOTIFICATION_TYPES })
  type: string;

  @Prop({ required: true })
  title: string;

  @Prop({ default: '' })
  body: string;

  @Prop({ default: '' })
  link: string;

  @Prop({ default: false })
  read: boolean;
}

export const AppNotificationSchema = SchemaFactory.createForClass(AppNotification);
