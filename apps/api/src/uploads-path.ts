import { join } from "node:path";

/** Local image files served by the API at `/uploads`, next to the api package. */
export const uploadsDir = join(__dirname, "..", "uploads");
export const uploadsPublicPrefix = "/uploads";
