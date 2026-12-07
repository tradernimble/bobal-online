import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsArray, IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID } from "class-validator";
import { ShowCategory } from "../../catalog/entities/show.entity";

export class CreateShowDto {
  @ApiProperty({ example: "Odisha Theatre Showcase" })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty({ enum: ShowCategory, example: ShowCategory.THEATRES })
  @IsEnum(ShowCategory)
  category!: ShowCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string | null;

  /** Public media URL (field name is mediaUrl, not imageUrl). Prefer uploaded mediaUrls. */
  @ApiPropertyOptional({ description: "Hero/media image URL; use mediaUrl (not imageUrl)", nullable: true })
  @IsOptional()
  @IsString()
  mediaUrl?: string | null;

  @ApiPropertyOptional({ type: [String], description: "Uploaded image paths, first is the card image" })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  mediaUrls?: string[];

  @ApiProperty({ format: "uuid" })
  @IsUUID()
  venueId!: string;

  @ApiPropertyOptional({
    default: false,
    description: "Requires ≥1 active showtime and ≥1 active ticket type with inventory > 0",
  })
  @IsOptional()
  @IsBoolean()
  published?: boolean;
}

export class UpdateShowDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  title?: string;

  @ApiPropertyOptional({ enum: ShowCategory })
  @IsOptional()
  @IsEnum(ShowCategory)
  category?: ShowCategory;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ description: "Hero/media image URL; use mediaUrl (not imageUrl)", nullable: true })
  @IsOptional()
  @IsString()
  mediaUrl?: string | null;

  @ApiPropertyOptional({ type: [String], description: "Subset of already stored image paths, first is the card image" })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  mediaUrls?: string[];

  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  venueId?: string;

  @ApiPropertyOptional({
    description: "Publish gate applies when setting true; unpublish (false) always allowed",
  })
  @IsOptional()
  @IsBoolean()
  published?: boolean;
}
