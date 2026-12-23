import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AdminCapability, User, UserRole } from "../users/entities/user.entity";

function adminPath(request: { originalUrl?: string; url?: string; path?: string }): string {
  const raw = (request.originalUrl ?? request.url ?? request.path ?? "").split("?")[0];
  return raw.replace(/^\/api\/v1/, "") || "/";
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function vendorMayProceed(method: string, path: string, body: unknown): boolean {
  const verb = method.toUpperCase();

  if (verb === "GET" && (path === "/admin/venues" || path === "/admin/cities")) return true;
  if (verb === "POST" && path === "/admin/shows") {
    if (!isPlainObject(body)) return true;
    return body.published !== true;
  }
  if (verb === "POST" && /^\/admin\/shows\/[^/]+\/images$/.test(path)) return true;
  if (verb === "POST" && (path === "/admin/showtimes" || path === "/admin/ticket-types")) return true;
  if (verb === "PATCH" && /^\/admin\/shows\/[^/]+$/.test(path)) {
    if (!isPlainObject(body)) return false;
    const keys = Object.keys(body);
    return keys.length === 1 && keys[0] === "published" && body.published === true;
  }
  return false;
}

@Injectable()
export class AdminCapabilityGuard implements CanActivate {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const actor = request.user as { id?: string; role?: string } | undefined;
    if (!actor?.id || actor.role !== UserRole.ADMIN) return true;

    const row = await this.users.findOne({ where: { id: actor.id } });
    if (!row) return false;
    if (row.adminCapability === AdminCapability.FULL) return true;
    if (row.adminCapability !== AdminCapability.SHOW_CREATE) return false;

    return vendorMayProceed(request.method ?? "", adminPath(request), request.body);
  }
}
