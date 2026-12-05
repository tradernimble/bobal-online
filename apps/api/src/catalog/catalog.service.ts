import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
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
      .where("show.published = :published", { published: true });
    if (city) qb.andWhere("(city.slug = :city OR city.name ILIKE :cityName)", { city, cityName: `%${city}%` });
    if (category) qb.andWhere("show.category = :category", { category });
    if (search) qb.andWhere("(show.title ILIKE :search OR venue.name ILIKE :search)", { search: `%${search}%` });
    return qb.getMany();
  }

  async show(id: string) {
    const show = await this.showsRepo.findOne({ where: { id, published: true }, relations: ["venue", "venue.city"] });
    if (!show) throw new NotFoundException("Published show not found");
    const showtimes = await this.showtimesRepo.find({ where: { showId: id, active: true } });
    const result = await Promise.all(showtimes.map(async (showtime) => ({
      ...showtime,
      ticketTypes: await this.ticketTypesRepo.find({ where: { showtimeId: showtime.id, active: true } }),
    })));
    return { ...show, showtimes: result };
  }
}
