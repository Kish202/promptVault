import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export const BILLING_CYCLES = ['weekly', 'monthly', 'quarterly', 'yearly'] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const BILL_CATEGORIES = [
  'Streaming',
  'Utilities',
  'Phone & Internet',
  'Software',
  'Fitness',
  'Insurance',
  'Rent',
  'Education',
  'Other',
] as const;

@Schema({ _id: false })
export class Payment {
  @Prop({ required: true })
  date: Date;

  @Prop({ required: true })
  amount: number;
}
export const PaymentSchema = SchemaFactory.createForClass(Payment);

export type SubscriptionDocument = HydratedDocument<Subscription>;

@Schema({ timestamps: true })
export class Subscription {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true, index: true })
  user: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, min: 1 })
  amount: number;

  @Prop({ required: true, enum: BILLING_CYCLES })
  cycle: string;

  @Prop({ required: true, enum: BILL_CATEGORIES })
  category: string;

  @Prop({ required: true, index: true })
  nextDueDate: Date;

  @Prop({ default: 3, min: 0, max: 30 })
  reminderDaysBefore: number;

  @Prop({ default: false })
  autopay: boolean;

  @Prop({ type: [PaymentSchema], default: [] })
  paymentHistory: Payment[];

  @Prop({ type: Date, default: null })
  lastRemindedFor: Date | null;
}

export const SubscriptionSchema = SchemaFactory.createForClass(Subscription);
