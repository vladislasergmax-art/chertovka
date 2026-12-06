import { createHmac, timingSafeEqual } from "node:crypto";

const MAX_AUTH_AGE_SECONDS = 24 * 60 * 60;
const MAX_FUTURE_SKEW_SECONDS = 60;

export type VerifiedTelegramUser = {
  id: string;
};

/**
 * Verify Telegram Mini App initData using the bot-token HMAC scheme.
 * Never accept a Telegram user ID supplied separately by the client.
 */
export function verifyTelegramInitData(
  initData: string,
): VerifiedTelegramUser | null {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!botToken || !initData || initData.length > 16_384) return null;

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(initData);
  } catch {
    return null;
  }

  const entries = [...params.entries()];
  if (new Set(entries.map(([key]) => key)).size !== entries.length) return null;

  const receivedHash = params.get("hash");
  const authDateRaw = params.get("auth_date");
  const userRaw = params.get("user");
  if (
    !receivedHash ||
    !/^[a-f0-9]{64}$/i.test(receivedHash) ||
    !authDateRaw ||
    !userRaw
  ) {
    return null;
  }

  const authDate = Number(authDateRaw);
  const now = Math.floor(Date.now() / 1000);
  if (
    !Number.isSafeInteger(authDate) ||
    authDate > now + MAX_FUTURE_SKEW_SECONDS ||
    now - authDate > MAX_AUTH_AGE_SECONDS
  ) {
    return null;
  }

  const dataCheckString = entries
    .filter(([key]) => key !== "hash")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = createHmac("sha256", "WebAppData")
    .update(botToken)
    .digest();
  const expectedHash = createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest();

  const suppliedHash = Buffer.from(receivedHash, "hex");
  if (
    suppliedHash.length !== expectedHash.length ||
    !timingSafeEqual(suppliedHash, expectedHash)
  ) {
    return null;
  }

  try {
    const user: unknown = JSON.parse(userRaw);
    if (
      !user ||
      typeof user !== "object" ||
      Array.isArray(user) ||
      !("id" in user) ||
      (typeof user.id !== "number" && typeof user.id !== "string")
    ) {
      return null;
    }
    const id = String(user.id);
    if (!/^\d{1,20}$/.test(id)) return null;
    return { id };
  } catch {
    return null;
  }
}
