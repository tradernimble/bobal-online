import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID } from "class-validator";

export class CreateVenueDto {
  @ApiProperty({ example: "Rabindra Mandap" })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiPropertyOptional({ example: "Unit-1, Bhubaneswar" })
  @IsOptional()
  @IsString()
  address?: string | null;

  @ApiProperty({ format: "uuid" })
  @IsUUID()
  cityId!: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateVenueDto {
  @ApiPropertyOptional({ example: "Rabindra Mandap" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ example: "Unit-1, Bhubaneswar", nullable: true })
  @IsOptional()
  @IsString()
  address?: string | null;

  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  cityId?: string;

  /** Soft-deactivate / reactivate. Prefer this over hard DELETE. */
  @ApiPropertyOptional({ description: "Soft-deactivate (false) or reactivate (true)" })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
