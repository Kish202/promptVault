import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export const EXPENSE_CATEGORIES = [
  'Food',
  'Travel',
  'Stay',
  'Groceries',
  'Rent',
  'Utilities',
  'Shopping',
  'Entertainment',
  'Other',
] as const;
export const SPLIT_TYPES = ['equal', 'exact', 'percent'] as const;
export type SplitType = (typeof SPLIT_TYPES)[number];

@Schema({ _id: false })
export class Share {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  user: Types.ObjectId;

  @Prop({ required: true })
  amount: number;

  @Prop()
  percent?: number;
}
export const ShareSchema = SchemaFactory.createForClass(Share);

export type ExpenseDocument = HydratedDocument<Expense>;

@Schema({ timestamps: true })
export class Expense {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Group', required: true, index: true })
  group: Types.ObjectId;

  @Prop({ required: true, trim: true })
  description: string;

  @Prop({ required: true, min: 1 })
  amount: number;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  paidBy: Types.ObjectId;

  @Prop({ required: true, enum: EXPENSE_CATEGORIES })
  category: string;

  @Prop({ required: true, enum: SPLIT_TYPES })
  splitType: string;

  @Prop({ type: [ShareSchema], required: true })
  shares: Share[];

  @Prop({ default: () => new Date() })
  date: Date;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  createdBy: Types.ObjectId;
}

export const ExpenseSchema = SchemaFactory.createForClass(Expense);
