import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { City } from "../catalog/entities/city.entity";
import { FeeSetting } from "../catalog/entities/fee-setting.entity";
import { Show } from "../catalog/entities/show.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { Booking, BookingStatus } from "../bookings/entities/booking.entity";
import { Payment, PaymentStatus } from "../payments/entities/payment.entity";

/** Admin bookings list filters `from`/`to` against this column (ISO query params). */
export const ADMIN_BOOKINGS_DATE_FILTER_FIELD = "createdAt" as const;

/** Ops-facing payment summary on admin booking rows (null when no payment row yet). */
export type AdminBookingPaymentSummary = {
  id: string;
  status: PaymentStatus;
  amountPaise: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
};

export type AdminBookingListItem = Booking & {
  /** Lifecycle / confirmation status — same value as `status`. */
  confirmationStatus: BookingStatus;
  payment: AdminBookingPaymentSummary | null;
};

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Show) private readonly shows: Repository<Show>,
    @InjectRepository(Showtime) private readonly showtimes: Repository<Showtime>,
    @InjectRepository(TicketType) private readonly tickets: Repository<TicketType>,
    @InjectRepository(City) private readonly cities: Repository<City>,
    @InjectRepository(FeeSetting) private readonly fees: Repository<FeeSetting>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
  ) {}

  /**
   * Publish completeness: ≥1 active showtime and ≥1 active ticket type with inventory > 0
   * linked to those showtimes. Call before persisting published=true.
   */
  async assertShowPublishable(showId: string): Promise<void> {
    const activeShowtimes = await this.showtimes.find({ where: { showId, active: true } });
    if (activeShowtimes.length === 0) {
      throw new BadRequestException(
        "Cannot publish show: add at least one active showtime before publishing.",
      );
    }
    const showtimeIds = activeShowtimes.map((s) => s.id);
    const withInventory = await this.tickets
      .createQueryBuilder("ticket")
      .where("ticket.showtime_id IN (:...showtimeIds)", { showtimeIds })
      .andWhere("ticket.active = true")
      .andWhere("ticket.inventory > 0")
      .getCount();
    if (withInventory === 0) {
      throw new BadRequestException(
        "Cannot publish show: add at least one active ticket type with inventory (> 0) on an active showtime.",
      );
    }
  }

  async createShow(body: Partial<Show>) {
    const show = await this.shows.save(this.shows.create(body));
    if (show.published) {
      try {
        await this.assertShowPublishable(show.id);
      } catch (err) {
        await this.shows.delete(show.id);
        throw err;
      }
    }
    return show;
  }

  async updateShow(id: string, body: Partial<Show>) {
    const current = await this.shows.findOne({ where: { id } });
    if (!current) throw new NotFoundException("Show not found");
    const nextPublished = body.published !== undefined ? body.published : current.published;
    // Unpublish always allowed; gate only when resulting state is published.
    if (nextPublished === true && body.published === true) {
      await this.assertShowPublishable(id);
    }
    return this.shows.save({ ...current, ...body, id });
  }

  listCities() {
    return this.cities.find({ order: { name: "ASC" } });
  }

  async createCity(body: Partial<City>) {
    if (!body.name?.trim() || !body.slug?.trim()) {
      throw new BadRequestException("City name and slug are required");
    }
    const slug = body.slug.trim().toLowerCase();
    const existing = await this.cities.findOne({ where: { slug } });
    if (existing) {
      // Idempotent upsert by slug for admin UI retries.
      return this.cities.save({
        ...existing,
        name: body.name.trim(),
        active: body.active !== undefined ? body.active : existing.active,
      });
    }
    return this.cities.save(
      this.cities.create({
        name: body.name.trim(),
        slug,
        active: body.active !== undefined ? body.active : true,
      }),
    );
  }

  async updateCity(id: string, body: Partial<City>) {
    const current = await this.cities.findOne({ where: { id } });
    if (!current) throw new NotFoundException("City not found");
    const next = {
      ...current,
      ...(body.name !== undefined ? { name: body.name.trim() } : {}),
      ...(body.slug !== undefined ? { slug: body.slug.trim().toLowerCase() } : {}),
      ...(body.active !== undefined ? { active: body.active } : {}),
      id,
    };
    return this.cities.save(next);
  }

  async getFeeSetting() {
    const active = await this.fees.findOne({ where: { active: true } });
    if (active) return active;
    return this.fees.find({ order: { id: "ASC" }, take: 1 }).then((rows) => rows[0] ?? null);
  }

  async upsertFeeSetting(body: Partial<FeeSetting>) {
    if (body.platformFeePaise !== undefined && (!Number.isInteger(body.platformFeePaise) || body.platformFeePaise < 0)) {
      throw new BadRequestException("platformFeePaise must be a non-negative integer (paise)");
    }
    if (body.gstBasisPoints !== undefined && (!Number.isInteger(body.gstBasisPoints) || body.gstBasisPoints < 0)) {
      throw new BadRequestException("gstBasisPoints must be a non-negative integer (e.g. 1800 = 18%)");
    }

    let current = await this.fees.findOne({ where: { active: true } });
    if (!current) {
      const any = await this.fees.find({ take: 1 });
      current = any[0] ?? null;
    }

    if (!current) {
      return this.fees.save(
        this.fees.create({
          platformFeePaise: body.platformFeePaise ?? 0,
          gstBasisPoints: body.gstBasisPoints ?? 1800,
          active: body.active !== undefined ? body.active : true,
        }),
      );
    }

    const updated = {
      ...current,
      ...(body.platformFeePaise !== undefined ? { platformFeePaise: body.platformFeePaise } : {}),
      ...(body.gstBasisPoints !== undefined ? { gstBasisPoints: body.gstBasisPoints } : {}),
      ...(body.active !== undefined ? { active: body.active } : {}),
      id: current.id,
    };

    // Booking path reads the single active row; keep at most one active.
    if (updated.active) {
      await this.fees
        .createQueryBuilder()
        .update(FeeSetting)
        .set({ active: false })
        .where("id != :id AND active = true", { id: current.id })
        .execute();
    }

    return this.fees.save(updated);
  }

  async listBookings(opts: { from?: string; to?: string; showId?: string }) {
    const qb = this.bookings
      .createQueryBuilder("booking")
      .leftJoinAndSelect("booking.showtime", "showtime")
      .leftJoinAndSelect("showtime.show", "show")
      .leftJoinAndSelect("booking.ticketType", "ticketType")
      .leftJoinAndSelect("booking.user", "user")
      // Payment has no inverse relation on Booking; join by bookingId for ops status.
      .leftJoinAndMapOne("booking.payment", Payment, "payment", "payment.bookingId = booking.id")
      .orderBy("booking.createdAt", "DESC");

    if (opts.showId) {
      qb.andWhere("show.id = :showId", { showId: opts.showId });
    }

    if (opts.from) {
      const fromDate = parseIsoDate(opts.from, "from");
      qb.andWhere("booking.createdAt >= :from", { from: fromDate });
    }
    if (opts.to) {
      const toDate = parseIsoDate(opts.to, "to");
      qb.andWhere("booking.createdAt <= :to", { to: toDate });
    }

    const rows = await qb.getMany();
    const bookings: AdminBookingListItem[] = rows.map((row) => {
      const paymentEntity = (row as Booking & { payment?: Payment | null }).payment ?? null;
      // Drop raw join payload; expose ops summary + explicit confirmation alias.
      const { payment: _joined, ...booking } = row as Booking & { payment?: Payment | null };
      return {
        ...booking,
        confirmationStatus: booking.status,
        payment: paymentEntity
          ? {
              id: paymentEntity.id,
              status: paymentEntity.status,
              amountPaise: paymentEntity.amountPaise,
              providerOrderId: paymentEntity.providerOrderId,
              providerPaymentId: paymentEntity.providerPaymentId,
            }
          : null,
      };
    });

    return {
      meta: {
        dateFilterField: ADMIN_BOOKINGS_DATE_FILTER_FIELD,
        from: opts.from ?? null,
        to: opts.to ?? null,
      },
      bookings,
    };
  }
}

function parseIsoDate(value: string, label: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(`Invalid ${label} date; use ISO-8601 (e.g. 2026-12-01 or 2026-12-01T00:00:00.000Z)`);
  }
  return date;
}
