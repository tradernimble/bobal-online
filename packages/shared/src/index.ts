export { formatShowtime, ticketQrText, type TicketDetails } from "../ticket-qr.cjs";

export const brand = {
  colors: {
    teal: "#012626",
    orange: "#F07842",
    yellow: "#F4CE52",
    cream: "#FBF7EF",
    white: "#FFFFFF",
  },
} as const;

export interface HealthResponse {
  status: "ok";
  service: string;
  timestamp: string;
}

export const catalogCategories = [
  "theatres",
  "movies",
  "eco-retreats",
  "resorts",
  "water",
] as const;

export type CatalogCategory = (typeof catalogCategories)[number];
