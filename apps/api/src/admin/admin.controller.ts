import { BadRequestException, Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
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
import { Booking } from "../bookings/entities/booking.entity";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller("admin")
export class AdminController {
  constructor(
    @InjectRepository(Venue) private readonly venues: Repository<Venue>,
    @InjectRepository(Show) private readonly shows: Repository<Show>,
    @InjectRepository(Showtime) private readonly showtimes: Repository<Showtime>,
    @InjectRepository(TicketType) private readonly tickets: Repository<TicketType>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
  ) {}
  @Post("venues") createVenue(@Body() body: Partial<Venue>) { return this.venues.save(this.venues.create(body)); }
  @Patch("venues/:id") updateVenue(@Param("id") id: string, @Body() body: Partial<Venue>) { return this.venues.save({ ...body, id }); }
  @Post("shows") createShow(@Body() body: Partial<Show>) { return this.shows.save(this.shows.create(body)); }
  @Patch("shows/:id") updateShow(@Param("id") id: string, @Body() body: Partial<Show>) { return this.shows.save({ ...body, id }); }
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
  @Get("bookings") allBookings() { return this.bookings.find({ relations: ["showtime", "showtime.show", "ticketType", "user"], order: { createdAt: "DESC" } }); }
  @Get("shows/:showId/bookings") showBookings(@Param("showId") showId: string) {
    return this.bookings.createQueryBuilder("booking").leftJoinAndSelect("booking.showtime", "showtime").leftJoinAndSelect("showtime.show", "show").leftJoinAndSelect("booking.ticketType", "ticket")
      .where("show.id = :showId", { showId }).getMany();
  }
}
