import { ConflictException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomBytes } from "node:crypto";
import * as bcrypt from "bcryptjs";
import { Repository } from "typeorm";
import { AdminService } from "../admin/admin.service";
import { CreateVenueDto, UpdateVenueDto } from "../admin/dto";
import { Venue } from "../catalog/entities/venue.entity";
import { AdminCapability, User, UserRole } from "../users/entities/user.entity";
import { CreateVendorDto } from "./dto/create-vendor.dto";

export type SuperAdminVenueListItem = {
  id: string;
  name: string;
  address: string | null;
  cityId: string;
  active: boolean;
  city: { id: string; name: string; slug: string; active: boolean };
};

export type SuperAdminVendorListItem = {
  id: string;
  name: string;
  email: string;
  mobile: string | null;
  role: "admin";
  createdAt: string;
};

export type SuperAdminVendorCreateResult = SuperAdminVendorListItem & {
  credentials: { email: string; password: string };
};

const VENDOR_CONFLICT = "Email or mobile already registered";
const BCRYPT_ROUNDS = 12;

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: string; driverError?: { code?: string } };
  return candidate.code === "23505" || candidate.driverError?.code === "23505";
}

function toVendorListItem(user: User): SuperAdminVendorListItem {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: "admin",
    createdAt: user.createdAt instanceof Date ? user.createdAt.toISOString() : String(user.createdAt),
  };
}

@Injectable()
export class SuperAdminService {
  constructor(
    private readonly admin: AdminService,
    @InjectRepository(Venue) private readonly venues: Repository<Venue>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async listVenues(): Promise<SuperAdminVenueListItem[]> {
    const rows = await this.venues.find({ relations: ["city"], order: { name: "ASC" } });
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
    return this.admin.createVenue(body);
  }

  updateVenue(id: string, body: UpdateVenueDto) {
    return this.admin.updateVenue(id, body);
  }

  listCities() {
    return this.admin.listCities();
  }

  async listVendors(): Promise<SuperAdminVendorListItem[]> {
    const rows = await this.users.find({
      where: { role: UserRole.ADMIN },
      order: { name: "ASC", email: "ASC" },
    });
    return rows.map(toVendorListItem);
  }

  async createVendor(body: CreateVendorDto): Promise<SuperAdminVendorCreateResult> {
    const name = body.name.trim();
    const email = body.email.trim().toLowerCase();
    const mobile = body.mobile.trim();

    const existing = await this.users
      .createQueryBuilder("user")
      .where("LOWER(user.email) = :email", { email })
      .orWhere("user.mobile = :mobile", { mobile })
      .getOne();
    if (existing) throw new ConflictException(VENDOR_CONFLICT);

    const password = randomBytes(12).toString("base64url");
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = this.users.create({
      name,
      email,
      mobile,
      passwordHash,
      role: UserRole.ADMIN,
      adminCapability: AdminCapability.SHOW_CREATE,
    });

    try {
      const saved = await this.users.save(user);
      return {
        ...toVendorListItem(saved),
        credentials: { email: saved.email, password },
      };
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(VENDOR_CONFLICT);
      throw error;
    }
  }
}
