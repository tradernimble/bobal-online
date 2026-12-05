import "reflect-metadata";
import { config } from "dotenv";
import { resolve } from "node:path";
import dataSource from "./data-source";
import { City } from "../catalog/entities/city.entity";
import { Venue } from "../catalog/entities/venue.entity";
import { Show, ShowCategory } from "../catalog/entities/show.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { FeeSetting } from "../catalog/entities/fee-setting.entity";

config({ path: resolve(process.cwd(), "../../.env") });

async function seed() {
  await dataSource.initialize();
  const cityRepo = dataSource.getRepository(City);
  let city = await cityRepo.findOne({ where: { slug: "bhubaneswar" } });
  city ??= await cityRepo.save(cityRepo.create({ name: "Bhubaneswar", slug: "bhubaneswar", active: true }));
  const venueRepo = dataSource.getRepository(Venue);
  let venue = await venueRepo.findOne({ where: { name: "Ravindra Mandap", cityId: city.id } });
  venue ??= await venueRepo.save(venueRepo.create({ name: "Ravindra Mandap", address: "Bhubaneswar, Odisha", cityId: city.id, active: true }));
  const showRepo = dataSource.getRepository(Show);
  let show = await showRepo.findOne({ where: { title: "Odisha Theatre Showcase", venueId: venue.id } });
  show ??= await showRepo.save(showRepo.create({ title: "Odisha Theatre Showcase", category: ShowCategory.THEATRES, description: "An evening of Odisha theatre.", venueId: venue.id, published: true }));
  const timeRepo = dataSource.getRepository(Showtime);
  let showtime = await timeRepo.findOne({ where: { showId: show.id } });
  showtime ??= await timeRepo.save(timeRepo.create({ showId: show.id, startsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), endsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000), active: true }));
  const ticketRepo = dataSource.getRepository(TicketType);
  for (const type of [{ name: "Balcony", pricePaise: 10000, inventory: 100 }, { name: "Orchestra", pricePaise: 20000, inventory: 50 }]) {
    const existing = await ticketRepo.findOne({ where: { showtimeId: showtime.id, name: type.name } });
    if (!existing) await ticketRepo.save(ticketRepo.create({ showtimeId: showtime.id, name: type.name, pricePaise: String(type.pricePaise), inventory: type.inventory, remaining: type.inventory, active: true }));
  }
  const feeRepo = dataSource.getRepository(FeeSetting);
  if (!(await feeRepo.findOne({ where: { active: true } }))) await feeRepo.save(feeRepo.create({ platformFeePaise: 4900, gstBasisPoints: 1800, active: true }));
  await dataSource.destroy();
  console.log("Bobal seed complete");
}
seed().catch((error) => { console.error(error); process.exit(1); });
