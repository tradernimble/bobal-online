import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsNotEmpty, IsString, Matches, MinLength } from "class-validator";

export class RegisterDto {
  @ApiProperty({ example: "customer@example.com" })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: "+919876543210" })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+?[0-9]{10,15}$/)
  mobile!: string;

  @ApiProperty({ example: "Asha Das" })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ minLength: 8, example: "strong-password" })
  @IsString()
  @MinLength(8)
  password!: string;
}
