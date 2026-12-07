import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Min } from "class-validator";

export class CreateTicketTypeDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  showtimeId!: string;

  @ApiProperty({ example: "Standard" })
  @IsString()
  @IsNotEmpty()
  name!: string;

  /** Integer paise (₹1 = 100). Stored as bigint string on the entity. */
  @ApiProperty({ example: 50000, description: "Price in integer paise" })
  @IsInt()
  @Min(0)
  pricePaise!: number;

  @ApiProperty({ example: 100, description: "Total inventory (≥ 0); remaining initialized to inventory" })
  @IsInt()
  @Min(0)
  inventory!: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateTicketTypeDto {
  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  showtimeId?: string;

  @ApiPropertyOptional({ example: "Standard" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ example: 50000, description: "Price in integer paise" })
  @IsOptional()
  @IsInt()
  @Min(0)
  pricePaise?: number;

  @ApiPropertyOptional({
    example: 100,
    description: "Total inventory (≥ 0); remaining adjusted by sold count",
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  inventory?: number;

  /** Soft-deactivate / reactivate. Prefer this over hard DELETE. */
  @ApiPropertyOptional({ description: "Soft-deactivate (false) or reactivate (true)" })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
