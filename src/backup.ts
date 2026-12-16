import {
  scryptSync,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
function derive(password: string, salt: Buffer) {
  if (password.length < 12) throw Error("Use at least 12 characters");
  return scryptSync(password, salt, 32, {
    N: 65536,
    r: 8,
    p: 2,
    maxmem: 128 * 1024 * 1024,
  });
}
export function seal(data: string, password: string) {
  const salt = randomBytes(16),
    iv = randomBytes(12),
    key = derive(password, salt);
  try {
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    return (
      "CM2." +
      Buffer.concat([
        salt,
        iv,
        cipher.update(data, "utf8"),
        cipher.final(),
        cipher.getAuthTag(),
      ]).toString("base64")
    );
  } finally {
    key.fill(0);
  }
}
export function unseal(data: string, password?: string) {
  if (!data.startsWith("CM2.")) {
    if (password !== undefined) throw Error("Expected encrypted export");
    return data;
  }
  if (!password) throw Error("Use encrypted restore in Settings");
  const b = Buffer.from(data.slice(4), "base64"),
    key = derive(password, b.subarray(0, 16));
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, b.subarray(16, 28));
    decipher.setAuthTag(b.subarray(-16));
    return Buffer.concat([
      decipher.update(b.subarray(28, -16)),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw Error("Incorrect passphrase or damaged export");
  } finally {
    key.fill(0);
  }
}
