/**
 * Fresh diagnostic Graph send of bobalticketqr to SAME number as booking.
 * Captures full Meta response (no token printed).
 */
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("D:/Projects/Nimble Tech/bobal/apps/api/package.json"));
req("dotenv").config({ path: resolve("D:/Projects/Nimble Tech/bobal/.env") });

const TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;
const PHONE_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const V = process.env.WHATSAPP_API_VERSION || "v25.0";
const TEMPLATE = process.env.WHATSAPP_TEMPLATE_NAME || "bobalticketqr";
const LOCALE = process.env.WHATSAPP_TEMPLATE_LOCALE || "en";
const TO = "918658493910";

async function post(path, body) {
  const url = `https://graph.facebook.com/${V}/${path}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  return { status: res.status, ok: res.ok, body: json };
}

(async () => {
  console.log(
    JSON.stringify(
      {
        to: TO,
        template: TEMPLATE,
        locale: LOCALE,
        phoneNumberId: PHONE_ID,
        apiVersion: V,
        tokenLen: TOKEN?.length,
      },
      null,
      2
    )
  );

  // 1) Minimal hello_world first (no media) — isolates template/header issues
  console.log("\n=== Probe A: hello_world en_US ===");
  const hello = await post(`${PHONE_ID}/messages`, {
    messaging_product: "whatsapp",
    to: TO,
    type: "template",
    template: { name: "hello_world", language: { code: "en_US" } },
  });
  console.log(JSON.stringify(hello, null, 2));

  // 2) Same shape as product template (named params + header image)
  const qrUrl =
    "https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=BOBAL-05AE611C";
  console.log("\n=== Probe B: bobalticketqr with header image ===");
  const ticket = await post(`${PHONE_ID}/messages`, {
    messaging_product: "whatsapp",
    to: TO,
    type: "template",
    template: {
      name: TEMPLATE,
      language: { code: LOCALE },
      components: [
        {
          type: "header",
          parameters: [{ type: "image", image: { link: qrUrl } }],
        },
        {
          type: "body",
          parameters: [
            {
              type: "text",
              parameter_name: "customer_name",
              text: "Sunil kumar Majhi",
            },
            {
              type: "text",
              parameter_name: "event_name",
              text: "Odisha Theatre Showcase",
            },
            {
              type: "text",
              parameter_name: "booking_id",
              text: "BOBAL-05AE611C",
            },
            {
              type: "text",
              parameter_name: "event_datetime",
              text: "12 Dec 2026, 06:04 pm",
            },
            {
              type: "text",
              parameter_name: "ticket_count",
              text: "1",
            },
          ],
        },
      ],
    },
  });
  console.log(JSON.stringify(ticket, null, 2));

  // 3) Try fetch templates via phone-number related edges / message_templates on known IDs
  console.log("\n=== Probe C: GET message_templates via phone owner fields ===");
  for (const fields of [
    `${PHONE_ID}?fields=id,display_phone_number,verified_name`,
  ]) {
    const res = await fetch(`https://graph.facebook.com/${V}/${fields}`, {
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
    console.log(fields, res.status, JSON.stringify(await res.json()).slice(0, 800));
  }

  // Attempt template search by name using /{PHONE_ID} sibling — some apps expose via WABA in JWT
  // Try common pattern: GET /{waba-id}/message_templates — discover via phone numbers search
  const search = await fetch(
    `https://graph.facebook.com/${V}/message_templates?name=${encodeURIComponent(TEMPLATE)}`,
    { headers: { Authorization: `Bearer ${TOKEN}` } }
  );
  console.log(
    "\nmessage_templates root",
    search.status,
    JSON.stringify(await search.json()).slice(0, 1000)
  );
})().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
