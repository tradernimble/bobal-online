/**
 * Diagnose WhatsApp "sent but not received" for booking 05ae611c-...
 * NEVER prints access token.
 */
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("D:/Projects/Nimble Tech/bobal/apps/api/package.json"));
req("dotenv").config({ path: resolve("D:/Projects/Nimble Tech/bobal/.env") });
const { Client } = req("pg");

const BOOKING_ID = "05ae611c-2b7b-4f6e-b3db-31ed7f2bc70b";
const WAMID =
  "wamid.HBgMOTE4NjU4NDkzOTEwFQIAERgSNjk0NEU1RjBGODJBRERCOEU2AA==";
const API_VERSION = process.env.WHATSAPP_API_VERSION || "v25.0";
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;
const TEMPLATE = process.env.WHATSAPP_TEMPLATE_NAME || "bobalticketqr";
const LOCALE = process.env.WHATSAPP_TEMPLATE_LOCALE || "en";

function redactAuth(headers) {
  const h = { ...headers };
  if (h.Authorization) h.Authorization = "Bearer ***";
  return h;
}

async function graph(path, opts = {}) {
  const url = path.startsWith("http")
    ? path
    : `https://graph.facebook.com/${API_VERSION}/${path}`;
  const res = await fetch(url, {
    ...opts,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = { raw: text.slice(0, 500) };
  }
  return { status: res.status, ok: res.ok, body, url };
}

function decodeWamidRecipientHint(wamid) {
  // wamid.HBgMOTE4NjU4NDkzOTEwFQIA... — middle segment often base64 of phone
  try {
    const b64 = wamid.replace(/^wamid\./, "").split("FQIA")[0];
    // strip leading HBg which is common prefix
    const payload = Buffer.from(b64, "base64").toString("utf8");
    return { b64Prefix: b64, decoded: payload };
  } catch (e) {
    return { error: String(e.message || e) };
  }
}

(async () => {
  if (!TOKEN || !PHONE_NUMBER_ID) {
    console.error("MISSING_ENV", {
      token: !!TOKEN,
      phoneId: !!PHONE_NUMBER_ID,
    });
    process.exit(1);
  }
  console.log(
    JSON.stringify(
      {
        env: {
          apiVersion: API_VERSION,
          phoneNumberId: PHONE_NUMBER_ID,
          template: TEMPLATE,
          locale: LOCALE,
          tokenLen: TOKEN.length,
          tokenPrefix: TOKEN.slice(0, 4),
        },
        wamidDecode: decodeWamidRecipientHint(WAMID),
      },
      null,
      2
    )
  );

  // --- DB ---
  const c = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 15000,
  });
  await c.connect();
  const logs = await c.query(
    `SELECT id, channel, status, from_address, error,
            provider_message_id, created_at, updated_at
     FROM notification_logs
     WHERE booking_id = $1
     ORDER BY channel`,
    [BOOKING_ID]
  );
  const booking = await c.query(
    `SELECT id, status, attendee_name, attendee_mobile, attendee_email,
            ticket_reference, quantity, created_at, updated_at
     FROM bookings WHERE id = $1`,
    [BOOKING_ID]
  );
  console.log("\n=== DB notification_logs ===");
  console.log(JSON.stringify(logs.rows, null, 2));
  console.log("\n=== DB booking ===");
  console.log(JSON.stringify(booking.rows, null, 2));
  await c.end();

  // --- Graph: phone number ---
  console.log("\n=== Graph phone_number_id ===");
  const phoneInfo = await graph(
    `${PHONE_NUMBER_ID}?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status,platform_type,throughput,webhook_configuration,is_official_business_account,account_mode,name_status,new_name_status`
  );
  console.log(JSON.stringify(phoneInfo, null, 2));

  // Discover WABA id
  console.log("\n=== Graph phone -> WABA ===");
  const wabaProbe = await graph(
    `${PHONE_NUMBER_ID}?fields=id,account_mode,whatsapp_business_account`
  );
  console.log(JSON.stringify(wabaProbe, null, 2));

  // Alternative: GET /{phone-number-id} with debug / owned WABA via business
  console.log("\n=== Graph debug_token (app id only) ===");
  const debugTok = await graph(
    `debug_token?input_token=${encodeURIComponent(TOKEN)}`
  );
  // strip any token-like fields if present
  const dbg = debugTok.body?.data
    ? {
        status: debugTok.status,
        app_id: debugTok.body.data.app_id,
        type: debugTok.body.data.type,
        is_valid: debugTok.body.data.is_valid,
        expires_at: debugTok.body.data.expires_at,
        data_access_expires_at: debugTok.body.data.data_access_expires_at,
        scopes: debugTok.body.data.scopes,
        granular_scopes: debugTok.body.data.granular_scopes,
      }
    : { status: debugTok.status, body: debugTok.body };
  console.log(JSON.stringify(dbg, null, 2));

  // Try message GET by wamid (often unsupported)
  console.log("\n=== Graph GET message by wamid (may 400) ===");
  const msgGet = await graph(WAMID);
  console.log(JSON.stringify(msgGet, null, 2));

  // Also try phone_number_id/messages?ids=
  console.log("\n=== Graph messages?ids=wamid ===");
  const msgIds = await graph(
    `${PHONE_NUMBER_ID}/messages?ids=${encodeURIComponent(WAMID)}`
  );
  console.log(JSON.stringify(msgIds, null, 2));

  // WABA discovery via /me/whatsapp_business_accounts or owned assets
  console.log("\n=== Graph me businesses / WABA ===");
  const me = await graph(`me?fields=id,name`);
  console.log("me", JSON.stringify(me, null, 2));
  const wabas = await graph(
    `me/whatsapp_business_accounts?fields=id,name,currency,timezone_id,message_template_namespace,account_review_status`
  );
  console.log("wabas", JSON.stringify(wabas, null, 2));

  // If we got WABA id from phone or me, fetch template
  let wabaId =
    wabaProbe.body?.whatsapp_business_account?.id ||
    wabas.body?.data?.[0]?.id ||
    null;

  // Also try: GET /{phone-number-id}/whatsapp_business_account
  const wabaEdge = await graph(`${PHONE_NUMBER_ID}/whatsapp_business_account`);
  console.log("\n=== phone_number_id/whatsapp_business_account ===");
  console.log(JSON.stringify(wabaEdge, null, 2));
  if (wabaEdge.body?.id) wabaId = wabaEdge.body.id;
  if (wabaEdge.body?.data?.[0]?.id) wabaId = wabaEdge.body.data[0].id;

  if (wabaId) {
    console.log("\n=== WABA id ===", wabaId);
    const templates = await graph(
      `${wabaId}/message_templates?name=${encodeURIComponent(TEMPLATE)}&fields=name,status,category,language,quality_score,rejected_reason,components,id`
    );
    console.log("\n=== Template bobalticketqr ===");
    console.log(JSON.stringify(templates, null, 2));

    const phoneList = await graph(
      `${wabaId}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status,platform_type,throughput,is_official_business_account,account_mode,name_status`
    );
    console.log("\n=== WABA phone_numbers ===");
    console.log(JSON.stringify(phoneList, null, 2));
  } else {
    console.log("\n=== NO WABA ID discovered ===");
  }

  // Recipient quality / check if number can receive (contacts check is deprecated; try messaging_limit)
  console.log("\n=== Done probes (no send yet) ===");
})().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
