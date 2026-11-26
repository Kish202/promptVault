import { Transform } from 'class-transformer';
import { IsArray, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { AI_MODELS, CATEGORIES } from '../schemas/prompt.schema';

export class CreatePromptDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  content: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsIn(AI_MODELS)
  model: string;

  @IsIn(CATEGORIES)
  category: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) =>
    Array.isArray(value)
      ? [...new Set(value.map((t: string) => t.trim().toLowerCase()).filter(Boolean))]
      : value,
  )
  tags?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(50)
  author?: string;
}
