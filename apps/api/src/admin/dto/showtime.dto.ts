import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsDateString, IsOptional, IsUUID } from "class-validator";

export class CreateShowtimeDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  showId!: string;

  @ApiProperty({ example: "2026-12-20T18:30:00.000Z", description: "ISO-8601 start" })
  @IsDateString()
  startsAt!: string;

  /** Optional end; omit when showtime is open-ended / unknown duration. */
  @ApiPropertyOptional({
    example: "2026-12-20T21:00:00.000Z",
    description: "ISO-8601 end; optional",
    nullable: true,
  })
  @IsOptional()
  @IsDateString()
  endsAt?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateShowtimeDto {
  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  showId?: string;

  @ApiPropertyOptional({ example: "2026-12-20T18:30:00.000Z" })
  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @ApiPropertyOptional({
    example: "2026-12-20T21:00:00.000Z",
    description: "ISO-8601 end; optional / nullable",
    nullable: true,
  })
  @IsOptional()
  @IsDateString()
  endsAt?: string | null;

  /** Soft-deactivate / reactivate. Prefer this over hard DELETE. */
  @ApiPropertyOptional({ description: "Soft-deactivate (false) or reactivate (true)" })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
