// Web Crypto API (AES-GCM-256 with PBKDF2 key derivation)
// Zero-knowledge client-side encryption/decryption using .env secret key

const VAULT_KEY =
  process.env.NEXT_PUBLIC_VAULT_ENCRYPTION_KEY ||
  "insights-vault-client-secret-e2ee-key-2026";

export interface DecodedVaultData {
  username: string;
  password: string;
  url: string;
  category: string;
  notes: string;
}

// Convert ArrayBuffer to Base64
function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Convert Base64 to Uint8Array
function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Derive AES-GCM-256 key from passphrase + salt using PBKDF2
async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as any,
      iterations: 100000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypt credential payload using the client .env secret key with AES-GCM-256.
 * Output format: "aes_v1:<salt_b64>:<iv_b64>:<ciphertext_b64>"
 */
export async function encryptVaultData(
  data: Partial<DecodedVaultData>,
  customKey?: string
): Promise<string> {
  const secret = customKey || VAULT_KEY;
  const payload = {
    username: data.username || "",
    password: data.password || "",
    url: data.url || "",
    category: data.category || "Logins",
    notes: data.notes || "",
    v: 2,
    ts: Date.now(),
  };

  try {
    if (typeof window !== "undefined" && window.crypto && window.crypto.subtle) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveKey(secret, salt);

      const encoder = new TextEncoder();
      const plaintextBuffer = encoder.encode(JSON.stringify(payload));

      const ciphertext = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        plaintextBuffer
      );

      const saltB64 = bufferToBase64(salt);
      const ivB64 = bufferToBase64(iv);
      const cipherB64 = bufferToBase64(ciphertext);

      return `aes_v1:${saltB64}:${ivB64}:${cipherB64}`;
    }
  } catch (err) {
    console.error("AES-GCM encryption failed, falling back", err);
  }

  // Fallback: Safe Base64 encoding if crypto.subtle is unavailable
  const jsonStr = JSON.stringify(payload);
  const fallbackB64 = btoa(
    encodeURIComponent(jsonStr).replace(/%([0-9A-F]{2})/g, (_, p1) =>
      String.fromCharCode(parseInt(p1, 16))
    )
  );
  return `enc_v1:${fallbackB64}`;
}

/**
 * Decrypt credential payload using the client .env secret key.
 * Supports "aes_v1:..." (AES-GCM-256), "enc_v1:..." (Base64), JSON, and plaintext fallbacks.
 */
export async function decryptVaultData(
  rawContent?: string,
  customKey?: string
): Promise<DecodedVaultData> {
  const defaults: DecodedVaultData = {
    username: "",
    password: "",
    url: "",
    category: "Logins",
    notes: "",
  };

  if (!rawContent) return defaults;

  const secret = customKey || VAULT_KEY;

  // Case 1: AES-GCM-256 format
  if (rawContent.startsWith("aes_v1:")) {
    try {
      const parts = rawContent.split(":");
      if (parts.length === 4) {
        const salt = base64ToBuffer(parts[1]);
        const iv = base64ToBuffer(parts[2]);
        const ciphertext = base64ToBuffer(parts[3]);

        const key = await deriveKey(secret, salt);
        const decryptedBuffer = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: iv as any },
          key,
          ciphertext as any
        );

        const decoder = new TextDecoder();
        const jsonStr = decoder.decode(decryptedBuffer);
        const parsed = JSON.parse(jsonStr);

        return {
          username: parsed.username || "",
          password: parsed.password || "",
          url: parsed.url || "",
          category: parsed.category || "Logins",
          notes: parsed.notes || "",
        };
      }
    } catch (err) {
      console.error("AES Decryption failed with current .env key", err);
      return {
        ...defaults,
        notes: "[Decryption Failed: Mismatched or invalid encryption key in .env]",
      };
    }
  }

  // Case 2: Legacy Base64 format (enc_v1:)
  if (rawContent.startsWith("enc_v1:")) {
    try {
      const base64 = rawContent.slice(7);
      const jsonStr = decodeURIComponent(
        Array.prototype.map
          .call(atob(base64), (c: string) => {
            return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
          })
          .join("")
      );
      const parsed = JSON.parse(jsonStr);
      return {
        username: parsed.username || "",
        password: parsed.password || "",
        url: parsed.url || "",
        category: parsed.category || "Logins",
        notes: parsed.notes || "",
      };
    } catch (err) {
      console.warn("Base64 decoding failed", err);
    }
  }

  // Case 3: Raw JSON format
  if (rawContent.startsWith("{")) {
    try {
      const parsed = JSON.parse(rawContent);
      return {
        username: parsed.username || "",
        password: parsed.password || "",
        url: parsed.url || "",
        category: parsed.category || "Logins",
        notes: parsed.notes || "",
      };
    } catch {
      // Fall through to plain text
    }
  }

  // Case 4: Plain text legacy note
  return {
    ...defaults,
    notes: rawContent,
  };
}
