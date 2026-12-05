import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { Booking, BookingStatus } from "./entities/booking.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { FeeSetting } from "../catalog/entities/fee-setting.entity";
import { CreateBookingDto } from "./dto/create-booking.dto";

@Injectable()
export class BookingsService implements OnModuleInit {
  constructor(private readonly dataSource: DataSource, @InjectRepository(Booking) private readonly bookings: Repository<Booking>) {}

  onModuleInit() {
    setInterval(() => void this.expireHolds(), 60_000);
  }

  async create(dto: CreateBookingDto, userId?: string) {
    return this.dataSource.transaction(async (manager) => {
      const ticket = await manager.getRepository(TicketType).createQueryBuilder("ticket")
        .setLock("pessimistic_write").where("ticket.id = :id", { id: dto.ticketTypeId }).getOne();
      if (!ticket || !ticket.active) throw new NotFoundException("Ticket type not found");
      const showtime = await manager.getRepository(Showtime).findOne({ where: { id: dto.showtimeId, active: true }, relations: ["show", "show.venue"] });
      if (!showtime || ticket.showtimeId !== dto.showtimeId) throw new BadRequestException("Invalid showtime or ticket type");
      if (ticket.remaining < dto.quantity) throw new BadRequestException("Insufficient inventory");
      ticket.remaining -= dto.quantity;
      await manager.save(ticket);
      const fee = await manager.getRepository(FeeSetting).findOne({ where: { active: true } });
      const ticketTotal = Number(ticket.pricePaise) * dto.quantity;
      const platformFee = fee?.platformFeePaise ?? 0;
      const gst = Math.round((platformFee * (fee?.gstBasisPoints ?? 1800)) / 10000);
      const total = ticketTotal + platformFee + gst;
      const booking = manager.getRepository(Booking).create({
        ...dto, userId: userId ?? null, ticketTotalPaise: String(ticketTotal),
        platformFeePaise: platformFee, gstPaise: gst, totalPaise: String(total),
        status: BookingStatus.PENDING, holdExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      });
      return manager.save(booking);
    });
  }

  myTickets(userId: string) {
    return this.bookings.find({ where: { userId, status: BookingStatus.CONFIRMED }, relations: ["showtime", "showtime.show", "showtime.show.venue", "ticketType"], order: { createdAt: "DESC" } });
  }

  async expireHolds() {
    const expired = await this.bookings.find({ where: { status: BookingStatus.PENDING } });
    for (const booking of expired) {
      if (booking.holdExpiresAt.getTime() > Date.now()) continue;
      await this.dataSource.transaction(async (manager) => {
        const locked = await manager.getRepository(Booking).findOne({ where: { id: booking.id } });
        if (!locked || locked.status !== BookingStatus.PENDING) return;
        locked.status = BookingStatus.EXPIRED;
        await manager.save(locked);
        await manager.increment(TicketType, { id: locked.ticketTypeId }, "remaining", locked.quantity);
      });
    }
  }
}
