import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Put, Query, UseGuards } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { UserRole } from "../users/entities/user.entity";
import { Venue } from "../catalog/entities/venue.entity";
import { Show } from "../catalog/entities/show.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { City } from "../catalog/entities/city.entity";
import { FeeSetting } from "../catalog/entities/fee-setting.entity";
import { AdminService } from "./admin.service";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller("admin")
export class AdminController {
  constructor(
    @InjectRepository(Venue) private readonly venues: Repository<Venue>,
    @InjectRepository(Show) private readonly shows: Repository<Show>,
    @InjectRepository(Showtime) private readonly showtimes: Repository<Showtime>,
    @InjectRepository(TicketType) private readonly tickets: Repository<TicketType>,
    private readonly admin: AdminService,
  ) {}

  @Post("venues") createVenue(@Body() body: Partial<Venue>) { return this.venues.save(this.venues.create(body)); }
  @Patch("venues/:id") updateVenue(@Param("id") id: string, @Body() body: Partial<Venue>) { return this.venues.save({ ...body, id }); }

  @Post("shows") createShow(@Body() body: Partial<Show>) { return this.admin.createShow(body); }
  @Patch("shows/:id") updateShow(@Param("id") id: string, @Body() body: Partial<Show>) { return this.admin.updateShow(id, body); }

  @Get("shows")
  async allShows() {
    const shows = await this.shows.find({ relations: ["venue", "venue.city"] });
    return Promise.all(shows.map(async (show) => {
      const showtimes = await this.showtimes.find({ where: { showId: show.id }, order: { startsAt: "ASC" } });
      return {
        ...show,
        showtimes: await Promise.all(showtimes.map(async (showtime) => ({
          ...showtime,
          ticketTypes: await this.tickets.find({ where: { showtimeId: showtime.id } }),
        }))),
      };
    }));
  }

  @Post("showtimes") createShowtime(@Body() body: Partial<Showtime>) { return this.showtimes.save(this.showtimes.create(body)); }
  @Patch("showtimes/:id") updateShowtime(@Param("id") id: string, @Body() body: Partial<Showtime>) { return this.showtimes.save({ ...body, id }); }

  @Post("ticket-types") createTicket(@Body() body: Partial<TicketType>) {
    if (body.inventory !== undefined) body.remaining = body.inventory;
    return this.tickets.save(this.tickets.create(body));
  }

  @Patch("ticket-types/:id")
  async updateTicket(@Param("id") id: string, @Body() body: Partial<TicketType>) {
    const current = await this.tickets.findOne({ where: { id } });
    if (!current) throw new BadRequestException("Ticket type not found");
    const updated = { ...current, ...body, id };
    if (body.inventory !== undefined) {
      const sold = current.inventory - current.remaining;
      updated.remaining = Math.max(0, body.inventory - sold);
    }
    return this.tickets.save(updated);
  }

  /** List cities (including inactive) for admin venue attachment. */
  @Get("cities") listCities() { return this.admin.listCities(); }
  /** Create city; upserts by slug when slug already exists. */
  @Post("cities") createCity(@Body() body: Partial<City>) { return this.admin.createCity(body); }
  @Patch("cities/:id") updateCity(@Param("id") id: string, @Body() body: Partial<City>) { return this.admin.updateCity(id, body); }

  /** Active fee setting (platform fee paise + GST basis points), or null if none. */
  @Get("fee-settings") getFeeSetting() { return this.admin.getFeeSetting(); }
  /** Create if missing, else update the active (or sole) fee row. */
  @Put("fee-settings") upsertFeeSetting(@Body() body: Partial<FeeSetting>) { return this.admin.upsertFeeSetting(body); }
  @Patch("fee-settings") patchFeeSetting(@Body() body: Partial<FeeSetting>) { return this.admin.upsertFeeSetting(body); }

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
