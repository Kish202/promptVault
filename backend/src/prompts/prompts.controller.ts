import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { CreatePromptDto } from './dto/create-prompt.dto';
import { QueryPromptDto } from './dto/query-prompt.dto';
import { PromptsService } from './prompts.service';
import { AI_MODELS, CATEGORIES } from './schemas/prompt.schema';

@Controller('prompts')
export class PromptsController {
  constructor(private readonly promptsService: PromptsService) {}

  @Get()
  findAll(@Query() query: QueryPromptDto) {
    return this.promptsService.findAll(query);
  }

  @Get('meta')
  meta() {
    return { models: AI_MODELS, categories: CATEGORIES };
  }

  @Get('stats')
  stats() {
    return this.promptsService.stats();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.promptsService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreatePromptDto) {
    return this.promptsService.create(dto);
  }

  @Patch(':id/upvote')
  upvote(@Param('id') id: string) {
    return this.promptsService.increment(id, 'upvotes');
  }

  @Patch(':id/copy')
  copy(@Param('id') id: string) {
    return this.promptsService.increment(id, 'copies');
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.promptsService.remove(id);
  }
}
