import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from "class-validator";

function trimString({ value }: { value: unknown }) {
  return typeof value === "string" ? value.trim() : value;
}

function trimLowerEmail({ value }: { value: unknown }) {
  return typeof value === "string" ? value.trim().toLowerCase() : value;
}

/** Super-admin vendor create. Password and role are never accepted; the server generates both. */
export class CreateVendorDto {
  @ApiProperty({ example: "Asha Das", minLength: 1, maxLength: 255 })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @ApiProperty({ example: "vendor@example.com", maxLength: 255 })
  @Transform(trimLowerEmail)
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: "+919876543210" })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+?[0-9]{10,15}$/)
  mobile!: string;
}
