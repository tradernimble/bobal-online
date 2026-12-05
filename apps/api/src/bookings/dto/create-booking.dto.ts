import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, Min } from "class-validator";
export class CreateBookingDto {
  @IsUUID() @ApiProperty() showtimeId!: string;
  @IsUUID() @ApiProperty() ticketTypeId!: string;
  @IsString() @IsNotEmpty() @ApiProperty() attendeeName!: string;
  @Matches(/^\+?[0-9]{10,15}$/) @ApiProperty() attendeeMobile!: string;
  @IsOptional() @IsEmail() @ApiProperty({ required: false }) attendeeEmail?: string;
  @IsInt() @Min(1) @ApiProperty() quantity!: number;
}
