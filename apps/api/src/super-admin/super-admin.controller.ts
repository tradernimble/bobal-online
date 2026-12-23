import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { UserRole } from "../users/entities/user.entity";
import { CreateVenueDto, UpdateVenueDto } from "../admin/dto";
import { CreateVendorDto } from "./dto/create-vendor.dto";
import { SuperAdminService } from "./super-admin.service";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
@Controller("super-admin")
export class SuperAdminController {
  constructor(private readonly superAdmin: SuperAdminService) {}

  /** All venues, including inactive, each with city. */
  @Get("venues")
  listVenues() {
    return this.superAdmin.listVenues();
  }

  @Post("venues")
  createVenue(@Body() body: CreateVenueDto) {
    return this.superAdmin.createVenue(body);
  }

  /** Soft-deactivate via `{ "active": false }`; reactivate with `true`. No hard DELETE. */
  @Patch("venues/:id")
  updateVenue(@Param("id") id: string, @Body() body: UpdateVenueDto) {
    return this.superAdmin.updateVenue(id, body);
  }

  /** Cities for the venue city picker, including inactive. */
  @Get("cities")
  listCities() {
    return this.superAdmin.listCities();
  }

  /** Catalog operators (`users.role = admin`), including the seeded admin. */
  @Get("vendors")
  listVendors() {
    return this.superAdmin.listVendors();
  }

  /** Creates an admin operator and returns the generated password once. */
  @Post("vendors")
  createVendor(@Body() body: CreateVendorDto) {
    return this.superAdmin.createVendor(body);
  }
}
