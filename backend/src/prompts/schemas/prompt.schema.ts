import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const AI_MODELS = ['GPT', 'Claude', 'Gemini', 'Llama', 'Grok', 'Other'] as const;
export const CATEGORIES = ['Coding', 'Writing', 'Marketing', 'Learning', 'Image', 'Productivity'] as const;

export type PromptDocument = HydratedDocument<Prompt>;

@Schema({ timestamps: true })
export class Prompt {
  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true })
  content: string;

  @Prop({ trim: true, default: '' })
  description: string;

  @Prop({ required: true, enum: AI_MODELS })
  model: string;

  @Prop({ required: true, enum: CATEGORIES })
  category: string;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ trim: true, default: 'Anonymous' })
  author: string;

  @Prop({ default: 0 })
  upvotes: number;

  @Prop({ default: 0 })
  copies: number;
}

export const PromptSchema = SchemaFactory.createForClass(Prompt);
PromptSchema.index({ title: 'text', description: 'text', content: 'text', tags: 'text' });
