import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Put, Query, UploadedFiles, UseGuards, UseInterceptors } from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { AdminCapabilityGuard } from "../auth/admin-capability.guard";
import { Roles } from "../auth/roles.decorator";
import { UserRole } from "../users/entities/user.entity";
import { Show } from "../catalog/entities/show.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { AdminService, type UploadedShowImage } from "./admin.service";
import {
  CreateCityDto,
  CreateShowDto,
  CreateShowtimeDto,
  CreateTicketTypeDto,
  CreateVenueDto,
  UpdateCityDto,
  UpdateShowDto,
  UpdateShowtimeDto,
  UpdateTicketTypeDto,
  UpdateVenueDto,
  UpsertFeeSettingDto,
} from "./dto";

@UseGuards(JwtAuthGuard, RolesGuard, AdminCapabilityGuard)
@Roles(UserRole.ADMIN)
@Controller("admin")
export class AdminController {
  constructor(
    @InjectRepository(Show) private readonly shows: Repository<Show>,
    @InjectRepository(Showtime) private readonly showtimes: Repository<Showtime>,
    @InjectRepository(TicketType) private readonly tickets: Repository<TicketType>,
    private readonly admin: AdminService,
  ) {}

  /** Active venues with city for the show-create venue picker. */
  @Get("venues") listVenues() {
    return this.admin.listVenues();
  }

  @Post("venues") createVenue(@Body() body: CreateVenueDto) {
    return this.admin.createVenue(body);
  }

  /** Soft-deactivate via `{ "active": false }`; reactivate with `true`. No hard DELETE. */
  @Patch("venues/:id") updateVenue(@Param("id") id: string, @Body() body: UpdateVenueDto) {
    return this.admin.updateVenue(id, body);
  }

  @Post("shows") createShow(@Body() body: CreateShowDto) {
    return this.admin.createShow(body);
  }

  @Patch("shows/:id") updateShow(@Param("id") id: string, @Body() body: UpdateShowDto) {
    return this.admin.updateShow(id, body);
  }

  /** Store one or more show images on local disk. The first stored image remains the card image. */
  @Post("shows/:id/images")
  @UseInterceptors(FilesInterceptor("images", 12, {
    limits: { fileSize: 12 * 1024 * 1024 },
    fileFilter: (_req, file, callback) => {
      const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
      if (!allowed.includes(file.mimetype)) {
        callback(new BadRequestException("Only JPEG, PNG, WEBP, or GIF images can be uploaded."), false);
        return;
      }
      callback(null, true);
    },
  }))
  addShowImages(@Param("id") id: string, @UploadedFiles() files: UploadedShowImage[]) {
    return this.admin.addShowImages(id, files ?? []);
  }

  @Get("shows")
  async allShows() {
    const shows = await this.shows.find({ relations: ["venue", "venue.city"] });
    return Promise.all(
      shows.map(async (show) => {
        const showtimes = await this.showtimes.find({ where: { showId: show.id }, order: { startsAt: "ASC" } });
        return {
          ...show,
          showtimes: await Promise.all(
            showtimes.map(async (showtime) => ({
              ...showtime,
              ticketTypes: await this.tickets.find({ where: { showtimeId: showtime.id } }),
            })),
          ),
        };
      }),
    );
  }

  @Post("showtimes") createShowtime(@Body() body: CreateShowtimeDto) {
    return this.admin.createShowtime(body);
  }

  /** Soft-deactivate via `{ "active": false }`; reactivate with `true`. No hard DELETE. */
  @Patch("showtimes/:id") updateShowtime(@Param("id") id: string, @Body() body: UpdateShowtimeDto) {
    return this.admin.updateShowtime(id, body);
  }

  @Post("ticket-types") createTicket(@Body() body: CreateTicketTypeDto) {
    return this.admin.createTicketType(body);
  }

  /** Soft-deactivate via `{ "active": false }`; reactivate with `true`. No hard DELETE. */
  @Patch("ticket-types/:id") updateTicket(@Param("id") id: string, @Body() body: UpdateTicketTypeDto) {
    return this.admin.updateTicketType(id, body);
  }

  /** List cities (including inactive) for admin venue attachment. */
  @Get("cities") listCities() {
    return this.admin.listCities();
  }

  /** Create city; upserts by slug when slug already exists. */
  @Post("cities") createCity(@Body() body: CreateCityDto) {
    return this.admin.createCity(body);
  }

  @Patch("cities/:id") updateCity(@Param("id") id: string, @Body() body: UpdateCityDto) {
    return this.admin.updateCity(id, body);
  }

  /** Active fee setting (platform fee paise + GST basis points), or null if none. */
  @Get("fee-settings") getFeeSetting() {
    return this.admin.getFeeSetting();
  }

  /** Create if missing, else update the active (or sole) fee row. */
  @Put("fee-settings") upsertFeeSetting(@Body() body: UpsertFeeSettingDto) {
    return this.admin.upsertFeeSetting(body);
  }

  @Patch("fee-settings") patchFeeSetting(@Body() body: UpsertFeeSettingDto) {
    return this.admin.upsertFeeSetting(body);
  }

  /**
   * List bookings. Optional `from`/`to` ISO query params filter on booking.createdAt.
   * Each row includes confirmationStatus (booking lifecycle) and payment (null if none).
   */
  @Get("bookings")
  allBookings(@Query("from") from?: string, @Query("to") to?: string) {
    return this.admin.listBookings({ from, to });
  }

  /** Same shape as GET admin/bookings, scoped to a show. */
  @Get("shows/:showId/bookings")
  showBookings(
    @Param("showId") showId: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    return this.admin.listBookings({ showId, from, to });
  }
}
