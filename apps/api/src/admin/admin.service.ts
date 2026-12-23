import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { Repository } from "typeorm";
import { uploadsDir, uploadsPublicPrefix } from "../uploads-path";
import { City } from "../catalog/entities/city.entity";
import { FeeSetting } from "../catalog/entities/fee-setting.entity";
import { Show } from "../catalog/entities/show.entity";
import { Showtime } from "../catalog/entities/showtime.entity";
import { TicketType } from "../catalog/entities/ticket-type.entity";
import { Venue } from "../catalog/entities/venue.entity";
import { Booking, BookingStatus } from "../bookings/entities/booking.entity";
import { Payment, PaymentStatus } from "../payments/entities/payment.entity";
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

const imageExtensions: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

export type UploadedShowImage = {
  mimetype: string;
  buffer: Buffer;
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
    @InjectRepository(Venue) private readonly venues: Repository<Venue>,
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

  /** Active venues with city, sorted by name, for the admin/vendor show-create picker. */
  async listVenues() {
    const rows = await this.venues.find({
      where: { active: true },
      relations: ["city"],
      order: { name: "ASC" },
    });
    return rows.map((venue) => ({
      id: venue.id,
      name: venue.name,
      address: venue.address,
      cityId: venue.cityId,
      active: venue.active,
      city: {
        id: venue.city.id,
        name: venue.city.name,
        slug: venue.city.slug,
        active: venue.city.active,
      },
    }));
  }

  createVenue(body: CreateVenueDto) {
    return this.venues.save(
      this.venues.create({
        name: body.name.trim(),
        address: body.address ?? null,
        cityId: body.cityId,
        active: body.active !== undefined ? body.active : true,
      }),
    );
  }

  async updateVenue(id: string, body: UpdateVenueDto) {
    const current = await this.venues.findOne({ where: { id } });
    if (!current) throw new NotFoundException("Venue not found");
    return this.venues.save({
      ...current,
      ...(body.name !== undefined ? { name: body.name.trim() } : {}),
      ...(body.address !== undefined ? { address: body.address } : {}),
      ...(body.cityId !== undefined ? { cityId: body.cityId } : {}),
      ...(body.active !== undefined ? { active: body.active } : {}),
      id,
    });
  }

  async createShow(body: CreateShowDto) {
    const mediaUrls = this.initialMedia(body.mediaUrls, body.mediaUrl);
    const show = await this.shows.save(
      this.shows.create({
        title: body.title.trim(),
        category: body.category,
        description: body.description ?? null,
        mediaUrls,
        mediaUrl: mediaUrls[0] ?? null,
        venueId: body.venueId,
        published: body.published ?? false,
      }),
    );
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

  async updateShow(id: string, body: UpdateShowDto) {
    const current = await this.shows.findOne({ where: { id } });
    if (!current) throw new NotFoundException("Show not found");
    const nextPublished = body.published !== undefined ? body.published : current.published;
    // Unpublish always allowed; gate only when resulting state is published.
    if (nextPublished === true && body.published === true) {
      await this.assertShowPublishable(id);
    }
    const media = this.mediaPatch(current, body);
    return this.shows.save({
      ...current,
      ...(body.title !== undefined ? { title: body.title.trim() } : {}),
      ...(body.category !== undefined ? { category: body.category } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...media,
      ...(body.venueId !== undefined ? { venueId: body.venueId } : {}),
      ...(body.published !== undefined ? { published: body.published } : {}),
      id,
    });
  }

  /** Append uploaded files. The first stored path stays the card image (`mediaUrl`). */
  async addShowImages(id: string, files: UploadedShowImage[]) {
    const images = files.filter((file) => imageExtensions[file.mimetype] && file.buffer?.length);
    if (!images.length) {
      throw new BadRequestException("Upload at least one JPEG, PNG, WEBP, or GIF image.");
    }
    const current = await this.shows.findOne({ where: { id } });
    if (!current) throw new NotFoundException("Show not found");
    await mkdir(uploadsDir, { recursive: true });
    const added: string[] = [];
    for (const file of images) {
      const filename = `${randomUUID()}${imageExtensions[file.mimetype]}`;
      await writeFile(join(uploadsDir, filename), file.buffer);
      added.push(`${uploadsPublicPrefix}/${filename}`);
    }
    const mediaUrls = [...(current.mediaUrls ?? []), ...added];
    return this.shows.save({
      ...current,
      mediaUrls,
      mediaUrl: mediaUrls[0] ?? null,
      id,
    });
  }

  private initialMedia(urls?: string[] | null, single?: string | null): string[] {
    const list = (urls ?? []).map((url) => url.trim()).filter(Boolean);
    if (list.length > 0) return list;
    const one = single?.trim();
    return one ? [one] : [];
  }

  /** Keep only paths already stored on the show so a remote URL cannot replace an upload. */
  private retainKnownMedia(current: Show, urls: string[]): string[] {
    const allowed = new Set<string>();
    for (const url of current.mediaUrls ?? []) {
      if (url) allowed.add(url);
    }
    if (current.mediaUrl) allowed.add(current.mediaUrl);
    return urls.map((url) => url.trim()).filter((url) => allowed.has(url));
  }

  private mediaPatch(
    current: Show,
    body: { mediaUrl?: string | null; mediaUrls?: string[] },
  ): { mediaUrl: string | null; mediaUrls: string[] } | Record<string, never> {
    if (body.mediaUrls === undefined && body.mediaUrl === undefined) return {};
    const mediaUrls = body.mediaUrls !== undefined
      ? this.retainKnownMedia(current, body.mediaUrls)
      : this.initialMedia(undefined, body.mediaUrl);
    return { mediaUrls, mediaUrl: mediaUrls[0] ?? null };
  }

  createShowtime(body: CreateShowtimeDto) {
    return this.showtimes.save(
      this.showtimes.create({
        showId: body.showId,
        startsAt: new Date(body.startsAt),
        endsAt: body.endsAt ? new Date(body.endsAt) : null,
        active: body.active !== undefined ? body.active : true,
      }),
    );
  }

  async updateShowtime(id: string, body: UpdateShowtimeDto) {
    const current = await this.showtimes.findOne({ where: { id } });
    if (!current) throw new NotFoundException("Showtime not found");
    return this.showtimes.save({
      ...current,
      ...(body.showId !== undefined ? { showId: body.showId } : {}),
      ...(body.startsAt !== undefined ? { startsAt: new Date(body.startsAt) } : {}),
      ...(body.endsAt !== undefined ? { endsAt: body.endsAt ? new Date(body.endsAt) : null } : {}),
      ...(body.active !== undefined ? { active: body.active } : {}),
      id,
    });
  }

  createTicketType(body: CreateTicketTypeDto) {
    return this.tickets.save(
      this.tickets.create({
        showtimeId: body.showtimeId,
        name: body.name.trim(),
        pricePaise: String(body.pricePaise),
        inventory: body.inventory,
        remaining: body.inventory,
        active: body.active !== undefined ? body.active : true,
      }),
    );
  }

  async updateTicketType(id: string, body: UpdateTicketTypeDto) {
    const current = await this.tickets.findOne({ where: { id } });
    if (!current) throw new BadRequestException("Ticket type not found");
    const updated: TicketType = {
      ...current,
      ...(body.showtimeId !== undefined ? { showtimeId: body.showtimeId } : {}),
      ...(body.name !== undefined ? { name: body.name.trim() } : {}),
      ...(body.pricePaise !== undefined ? { pricePaise: String(body.pricePaise) } : {}),
      ...(body.active !== undefined ? { active: body.active } : {}),
      id,
    };
    if (body.inventory !== undefined) {
      const sold = current.inventory - current.remaining;
      updated.inventory = body.inventory;
      updated.remaining = Math.max(0, body.inventory - sold);
    }
    return this.tickets.save(updated);
  }

  listCities() {
    return this.cities.find({ order: { name: "ASC" } });
  }

  async createCity(body: CreateCityDto) {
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

  async updateCity(id: string, body: UpdateCityDto) {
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

  async upsertFeeSetting(body: UpsertFeeSettingDto) {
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
