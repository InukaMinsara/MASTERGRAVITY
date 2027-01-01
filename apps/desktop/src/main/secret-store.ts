import { app, safeStorage } from "electron";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { SecretStore } from "../../../../packages/model-hub/src/types";

type EncryptedSecrets = Record<string, string>;

export class DesktopSecretStore implements SecretStore {
  private readonly path = join(app.getPath("userData"), "secrets.enc.json");
  private cache: EncryptedSecrets | null = null;

  private async load(): Promise<EncryptedSecrets> {
    if (this.cache) return this.cache;
    try {
      this.cache = JSON.parse(await readFile(this.path, "utf8")) as EncryptedSecrets;
    } catch {
      this.cache = {};
    }
    return this.cache;
  }

  async getSecret(reference: string): Promise<string | null> {
    const entries = await this.load();
    const encrypted = entries[reference];
    if (!encrypted) return null;
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error("Windows secure storage is unavailable. Credentials cannot be decrypted safely.");
    }
    return safeStorage.decryptString(Buffer.from(encrypted, "base64"));
  }

  async hasSecret(reference: string): Promise<boolean> {
    const entries = await this.load();
    return Boolean(entries[reference]);
  }

  async setSecret(reference: string, value: string): Promise<void> {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error("Windows secure storage is unavailable. Refusing to save an API key in plaintext.");
    }
    const entries = await this.load();
    entries[reference] = safeStorage.encryptString(value).toString("base64");
    await mkdir(join(app.getPath("userData")), { recursive: true });
    await writeFile(this.path, JSON.stringify(entries), { mode: 0o600 });
    this.cache = entries;
  }

  async deleteSecret(reference: string): Promise<void> {
    const entries = await this.load();
    delete entries[reference];
    await writeFile(this.path, JSON.stringify(entries), { mode: 0o600 });
    this.cache = entries;
  }
}