import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsNotEmpty, IsOptional, IsString, Matches } from "class-validator";

export class CreateCityDto {
  @ApiProperty({ example: "Bhubaneswar" })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: "bhubaneswar", description: "URL slug; upsert key on create" })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, {
    message: "slug must be alphanumeric with optional hyphens",
  })
  slug!: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateCityDto {
  @ApiPropertyOptional({ example: "Bhubaneswar" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ example: "bhubaneswar" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, {
    message: "slug must be alphanumeric with optional hyphens",
  })
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
