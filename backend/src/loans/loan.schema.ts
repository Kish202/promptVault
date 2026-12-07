import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export const LOAN_SIDES = ['lent', 'borrowed'] as const;
export type LoanSide = (typeof LOAN_SIDES)[number];

export const LOAN_STATUSES = ['open', 'settled'] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

@Schema({ _id: false })
export class LoanRepayment {
  @Prop({ required: true })
  amount: number;

  @Prop({ required: true })
  date: Date;

  @Prop({ default: '' })
  note: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  recordedBy: Types.ObjectId;
}
export const LoanRepaymentSchema = SchemaFactory.createForClass(LoanRepayment);

export type LoanDocument = HydratedDocument<Loan>;

@Schema({ timestamps: true })
export class Loan {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true, index: true })
  owner: Types.ObjectId;

  /** From the owner's point of view: they lent this, or they borrowed it. */
  @Prop({ required: true, enum: LOAN_SIDES })
  side: LoanSide;

  @Prop({ required: true, trim: true })
  personName: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', default: null, index: true })
  personUser: Types.ObjectId | null;

  @Prop({ required: true })
  amount: number;

  @Prop({ required: true })
  remaining: number;

  @Prop({ default: '' })
  note: string;

  @Prop({ required: true })
  date: Date;

  @Prop({ type: Date, default: null })
  dueDate: Date | null;

  @Prop({ required: true, enum: LOAN_STATUSES, default: 'open', index: true })
  status: LoanStatus;

  @Prop({ type: [LoanRepaymentSchema], default: [] })
  repayments: LoanRepayment[];

  @Prop({ type: Date, default: null })
  lastRemindedFor: Date | null;
}

export const LoanSchema = SchemaFactory.createForClass(Loan);
