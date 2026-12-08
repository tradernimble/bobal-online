#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptDirectory, "..");

class MetaApiError extends Error {
  constructor(message, { httpStatus, code, subcode } = {}) {
    super(message);
    this.name = "MetaApiError";
    this.httpStatus = httpStatus;
    this.code = code;
    this.subcode = subcode;
  }
}

function parseArguments(argv) {
  const options = {
    envFile: path.join(repositoryRoot, ".env"),
    dryRun: false,
    persist: true,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--dry-run") {
      options.dryRun = true;
      continue;
    }
    if (argument === "--no-persist") {
      options.persist = false;
      continue;
    }

    const [flag, inlineValue] = argument.split("=", 2);
    const value = inlineValue ?? argv[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for ${flag}`);
    }
    if (inlineValue === undefined) index += 1;

    switch (flag) {
      case "--env":
        options.envFile = path.resolve(value);
        break;
      case "--name":
        options.name = value;
        break;
      case "--language":
        options.language = value;
        break;
      case "--api-version":
        options.apiVersion = value;
        break;
      case "--expiration-minutes":
        options.expirationMinutes = Number(value);
        break;
      case "--message-ttl-seconds":
        options.messageTtlSeconds = Number(value);
        break;
      default:
        throw new Error(`Unknown option: ${flag}`);
    }
  }

  if (options.dryRun) options.persist = false;
  return options;
}

function parseDotEnv(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Environment file not found: ${filePath}`);
  }

  const values = {};
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const match = rawLine.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;

    let value = match[2].trim();
    if (
      value.length >= 2 &&
      ((value.startsWith("\"") && value.endsWith("\"")) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

function persistSafeValues(filePath, entries) {
  let content = fs.readFileSync(filePath, "utf8");
  const newline = content.includes("\r\n") ? "\r\n" : "\n";

  for (const [key, value] of Object.entries(entries)) {
    const line = `${key}=${value}`;
    const pattern = new RegExp(`^${key}=.*$`, "m");
    if (pattern.test(content)) {
      content = content.replace(pattern, line);
    } else {
      if (content.length > 0 && !content.endsWith("\n")) content += newline;
      content += `${line}${newline}`;
    }
  }

  fs.writeFileSync(filePath, content, "utf8");
}

function requireIntegerInRange(value, name, minimum, maximum) {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer from ${minimum} to ${maximum}`);
  }
}

async function graphRequest(url, options) {
  const response = await fetch(url, options);
  const responseText = await response.text();
  let body = {};
  if (responseText) {
    try {
      body = JSON.parse(responseText);
    } catch {
      body = {};
    }
  }

  if (!response.ok) {
    const error = body.error ?? {};
    throw new MetaApiError(error.message || "Meta Graph API request failed", {
      httpStatus: response.status,
      code: error.code,
      subcode: error.error_subcode,
    });
  }
  return body;
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const fileEnvironment = parseDotEnv(options.envFile);
  const environment = { ...fileEnvironment, ...process.env };

  const name = options.name ?? environment.WHATSAPP_OTP_TEMPLATE_NAME ?? "bobal_mobile_login_otp";
  const language = options.language ?? environment.WHATSAPP_OTP_TEMPLATE_LOCALE ?? "en_US";
  const apiVersion = options.apiVersion ?? environment.WHATSAPP_API_VERSION ?? "v25.0";
  const expirationMinutes = options.expirationMinutes ?? 5;
  const messageTtlSeconds = options.messageTtlSeconds ?? 300;

  if (!/^[a-z0-9_]{1,512}$/.test(name)) {
    throw new Error("Template name must contain only lowercase letters, numbers, and underscores");
  }
  if (!/^v\d+\.\d+$/.test(apiVersion)) {
    throw new Error("API version must use the form v25.0");
  }
  requireIntegerInRange(expirationMinutes, "Expiration minutes", 1, 90);
  requireIntegerInRange(messageTtlSeconds, "Message TTL seconds", 30, 900);

  const safeConfiguration = {
    WHATSAPP_API_VERSION: apiVersion,
    WHATSAPP_OTP_TEMPLATE_NAME: name,
    WHATSAPP_OTP_TEMPLATE_LOCALE: language,
  };
  if (options.persist) persistSafeValues(options.envFile, safeConfiguration);

  const payload = {
    name,
    language,
    category: "authentication",
    message_send_ttl_seconds: messageTtlSeconds,
    components: [
      { type: "body", add_security_recommendation: true },
      { type: "footer", code_expiration_minutes: expirationMinutes },
      {
        type: "buttons",
        buttons: [{ type: "otp", otp_type: "copy_code", text: "Copy Code" }],
      },
    ],
  };

  if (options.dryRun) {
    console.log(
      JSON.stringify(
        {
          result: "dry-run",
          name,
          language,
          category: payload.category,
          apiVersion,
          expirationMinutes,
          messageTtlSeconds,
        },
        null,
        2,
      ),
    );
    return;
  }

  const token = environment.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = environment.WHATSAPP_PHONE_NUMBER_ID;
  let wabaId = environment.WHATSAPP_WABA_ID;
  if (!token) throw new Error("WHATSAPP_ACCESS_TOKEN is required");

  const authorizationHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  if (!wabaId) {
    if (!phoneNumberId) {
      throw new Error("WHATSAPP_PHONE_NUMBER_ID is required to discover WHATSAPP_WABA_ID");
    }
    const phone = await graphRequest(
      `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(phoneNumberId)}?fields=whatsapp_business_account`,
      { headers: authorizationHeaders },
    );
    wabaId = phone.whatsapp_business_account?.id;
    if (!wabaId) {
      throw new Error("Meta did not return a WhatsApp Business Account ID for the configured phone number");
    }
    if (options.persist) {
      persistSafeValues(options.envFile, { WHATSAPP_WABA_ID: wabaId });
    }
  }

  const result = await graphRequest(
    `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(wabaId)}/message_templates`,
    {
      method: "POST",
      headers: authorizationHeaders,
      body: JSON.stringify(payload),
    },
  );

  console.log(
    JSON.stringify(
      {
        result: "created",
        templateId: result.id ?? null,
        approvalStatus: result.status ?? "submitted",
        name,
        language,
        category: payload.category,
        apiVersion,
        wabaId,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  const report = {
    result: "failed",
    message: error instanceof Error ? error.message : "Unknown registration error",
  };
  if (error instanceof MetaApiError) {
    report.httpStatus = error.httpStatus ?? null;
    report.metaErrorCode = error.code ?? null;
    report.metaErrorSubcode = error.subcode ?? null;
  }
  console.error(JSON.stringify(report, null, 2));
  process.exitCode = 1;
});
