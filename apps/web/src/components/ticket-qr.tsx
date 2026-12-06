import QRCode from "qrcode";
import { ticketQrText, type TicketDetails } from "@/lib/ticket-link";

export async function TicketQr({ details }: { details: TicketDetails }) {
  const payload = ticketQrText(details);
  const svg = await QRCode.toString(payload, {
    type: "svg",
    margin: 4,
    errorCorrectionLevel: "Q",
    color: { dark: "#000000", light: "#ffffff" },
  });
  const markup = svg.replace(/^<\?xml[^>]*>\s*/i, "");

  return (
    <figure className="ticket-qr">
      <div
        className="ticket-qr-code"
        role="img"
        aria-label={payload}
        dangerouslySetInnerHTML={{ __html: markup }}
      />
      <figcaption>Scan with Google Lens. The ticket details appear as text.</figcaption>
    </figure>
  );
}
