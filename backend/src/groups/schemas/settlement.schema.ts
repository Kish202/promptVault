import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type SettlementDocument = HydratedDocument<Settlement>;

@Schema({ timestamps: true })
export class Settlement {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Group', required: true, index: true })
  group: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  from: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  to: Types.ObjectId;

  @Prop({ required: true, min: 1 })
  amount: number;

  @Prop({ default: '' })
  note: string;

  @Prop({ default: () => new Date() })
  date: Date;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  createdBy: Types.ObjectId;
}

export const SettlementSchema = SchemaFactory.createForClass(Settlement);
