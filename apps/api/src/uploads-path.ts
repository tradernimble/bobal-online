import { join } from "node:path";

/** Local image files served by the API at `/uploads`. */
export const uploadsDir = join(process.cwd(), "uploads");
export const uploadsPublicPrefix = "/uploads";
