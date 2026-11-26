import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, SortOrder, isValidObjectId } from 'mongoose';
import { CreatePromptDto } from './dto/create-prompt.dto';
import { QueryPromptDto } from './dto/query-prompt.dto';
import { Prompt, PromptDocument } from './schemas/prompt.schema';
import { SEED_PROMPTS } from './seed';

// _id is the final tiebreaker so skip/limit pages never overlap or drop items.
const SORTS: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1, _id: -1 },
  popular: { upvotes: -1, createdAt: -1, _id: -1 },
  copied: { copies: -1, createdAt: -1, _id: -1 },
};

@Injectable()
export class PromptsService implements OnModuleInit {
  constructor(@InjectModel(Prompt.name) private promptModel: Model<PromptDocument>) {}

  async onModuleInit() {
    await this.promptModel.bulkWrite<Prompt>(
      SEED_PROMPTS.map((p) => ({
        updateOne: { filter: { title: p.title }, update: { $setOnInsert: p }, upsert: true },
      })),
    );
  }

  create(dto: CreatePromptDto) {
    return this.promptModel.create(dto);
  }

  async findAll(query: QueryPromptDto) {
    const { search, model, category, tag, sort = 'newest', page = 1, limit = 5 } = query;
    const filter: FilterQuery<PromptDocument> = {};
    if (search) filter.$text = { $search: search };
    if (model) filter.model = model;
    if (category) filter.category = category;
    if (tag) filter.tags = tag.toLowerCase();

    const [items, total] = await Promise.all([
      this.promptModel
        .find(filter)
        .sort(SORTS[sort])
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.promptModel.countDocuments(filter),
    ]);
    const pages = Math.max(1, Math.ceil(total / limit));
    return {
      items,
      meta: {
        total,
        page,
        limit,
        pages,
        hasPrev: page > 1,
        hasNext: page < pages,
        from: total === 0 ? 0 : (page - 1) * limit + 1,
        to: Math.min(page * limit, total),
      },
    };
  }

  async findOne(id: string) {
    const prompt = isValidObjectId(id) ? await this.promptModel.findById(id).lean() : null;
    if (!prompt) throw new NotFoundException('Prompt not found');
    return prompt;
  }

  async increment(id: string, field: 'upvotes' | 'copies') {
    const prompt = isValidObjectId(id)
      ? await this.promptModel.findByIdAndUpdate(id, { $inc: { [field]: 1 } }, { new: true }).lean()
      : null;
    if (!prompt) throw new NotFoundException('Prompt not found');
    return prompt;
  }

  async remove(id: string) {
    const prompt = isValidObjectId(id) ? await this.promptModel.findByIdAndDelete(id).lean() : null;
    if (!prompt) throw new NotFoundException('Prompt not found');
    return { deleted: true };
  }

  async stats() {
    const [total, byModel, topTags] = await Promise.all([
      this.promptModel.estimatedDocumentCount(),
      this.promptModel.aggregate([
        { $group: { _id: '$model', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      this.promptModel.aggregate([
        { $unwind: '$tags' },
        { $group: { _id: '$tags', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
    ]);
    return { total, byModel, topTags };
  }
}
