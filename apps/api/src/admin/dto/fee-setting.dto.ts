import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsInt, IsOptional, Min } from "class-validator";

export class UpsertFeeSettingDto {
  @ApiPropertyOptional({ example: 4900, description: "Platform fee in integer paise (≥ 0)" })
  @IsOptional()
  @IsInt()
  @Min(0)
  platformFeePaise?: number;

  @ApiPropertyOptional({
    example: 1800,
    description: "GST in basis points (1800 = 18%)",
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  gstBasisPoints?: number;

  @ApiPropertyOptional({
    default: true,
    description: "At most one active fee row; activating deactivates others",
  })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
