import { ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsEmail, IsNotEmpty, IsString, Matches, ValidateIf } from "class-validator";

/** Present fields are validated. Omitted fields stay unchanged. Null is not "omitted". */
function isProvided(_: object, value: unknown) {
  return value !== undefined;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: "customer@example.com" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @ValidateIf(isProvided)
  @IsString()
  @IsNotEmpty()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: "+919876543210" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @ValidateIf(isProvided)
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+?[0-9]{10,15}$/)
  mobile?: string;
}
