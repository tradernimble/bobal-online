import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { City } from "./entities/city.entity";
import { Show } from "./entities/show.entity";
import { Showtime } from "./entities/showtime.entity";
import { TicketType } from "./entities/ticket-type.entity";

@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(City) private readonly citiesRepo: Repository<City>,
    @InjectRepository(Show) private readonly showsRepo: Repository<Show>,
    @InjectRepository(Showtime) private readonly showtimesRepo: Repository<Showtime>,
    @InjectRepository(TicketType) private readonly ticketTypesRepo: Repository<TicketType>,
  ) {}

  cities() { return this.citiesRepo.find({ where: { active: true } }); }

  async shows(city?: string, category?: string, search?: string) {
    const qb = this.showsRepo.createQueryBuilder("show")
      .leftJoinAndSelect("show.venue", "venue")
      .leftJoinAndSelect("venue.city", "city")
      .where("show.published = :published", { published: true })
      // Inactive venues must not appear in public discovery.
      .andWhere("venue.active = :venueActive", { venueActive: true });
    if (city) qb.andWhere("(city.slug = :city OR city.name ILIKE :cityName)", { city, cityName: `%${city}%` });
    if (category) qb.andWhere("show.category = :category", { category });
    if (search) qb.andWhere("(show.title ILIKE :search OR venue.name ILIKE :search)", { search: `%${search}%` });
    const shows = await qb.getMany();
    return this.enrichListShows(shows);
  }

  /** First uploaded image is the card image. `imageUrl` / `coverImageUrl` alias `mediaUrl` for existing clients. */
  private withPublicImages<T extends { mediaUrl?: string | null; mediaUrls?: string[] | null }>(show: T) {
    const listed = (show.mediaUrls ?? []).filter((url): url is string => Boolean(url));
    const mediaUrls = listed.length > 0 ? listed : show.mediaUrl ? [show.mediaUrl] : [];
    const mediaUrl = mediaUrls[0] ?? null;
    return {
      ...show,
      mediaUrls,
      mediaUrl,
      imageUrl: mediaUrl,
      coverImageUrl: mediaUrl,
    };
  }

  async show(id: string) {
    const show = await this.showsRepo
      .createQueryBuilder("show")
      .leftJoinAndSelect("show.venue", "venue")
      .leftJoinAndSelect("venue.city", "city")
      .where("show.id = :id", { id })
      .andWhere("show.published = :published", { published: true })
      .andWhere("venue.active = :venueActive", { venueActive: true })
      .getOne();
    if (!show) throw new NotFoundException("Published show not found");
    const showtimes = await this.showtimesRepo.find({
      where: { showId: id, active: true },
      order: { startsAt: "ASC" },
    });
    const result = await Promise.all(showtimes.map(async (showtime) => ({
      ...showtime,
      ticketTypes: await this.ticketTypesRepo.find({ where: { showtimeId: showtime.id, active: true } }),
    })));
    return this.withPublicImages({
      ...show,
      startingPricePaise: this.minActiveTicketPricePaise(result.flatMap((s) => s.ticketTypes)),
      showtimes: result,
    });
  }

  /** Batch-load active showtimes + min ticket price for list (no N+1). */
  private async enrichListShows(shows: Show[]) {
    if (shows.length === 0) return [];

    const showIds = shows.map((show) => show.id);
    const showtimes = await this.showtimesRepo.find({
      where: { showId: In(showIds), active: true },
      order: { startsAt: "ASC" },
    });

    const showtimeIds = showtimes.map((showtime) => showtime.id);
    const tickets = showtimeIds.length === 0
      ? []
      : await this.ticketTypesRepo.find({
          where: { showtimeId: In(showtimeIds), active: true },
        });

    const showtimesByShow = new Map<string, Showtime[]>();
    for (const showtime of showtimes) {
      const list = showtimesByShow.get(showtime.showId) ?? [];
      list.push(showtime);
      showtimesByShow.set(showtime.showId, list);
    }

    const ticketsByShowtime = new Map<string, TicketType[]>();
    for (const ticket of tickets) {
      const list = ticketsByShowtime.get(ticket.showtimeId) ?? [];
      list.push(ticket);
      ticketsByShowtime.set(ticket.showtimeId, list);
    }

    return shows.map((show) => {
      const showShowtimes = showtimesByShow.get(show.id) ?? [];
      const showTickets = showShowtimes.flatMap(
        (showtime) => ticketsByShowtime.get(showtime.id) ?? [],
      );
      return this.withPublicImages({
        ...show,
        startingPricePaise: this.minActiveTicketPricePaise(showTickets),
        // Active-only, ordered by startsAt — enough for Home date display without detail fetches.
        showtimes: showShowtimes,
      });
    });
  }

  /** Minimum active ticket price in paise (bigint string), or null when none. */
  private minActiveTicketPricePaise(tickets: Pick<TicketType, "pricePaise">[]): string | null {
    if (tickets.length === 0) return null;
    let min: bigint | null = null;
    for (const ticket of tickets) {
      const value = BigInt(ticket.pricePaise);
      if (min === null || value < min) min = value;
    }
    return min === null ? null : min.toString();
  }
}
