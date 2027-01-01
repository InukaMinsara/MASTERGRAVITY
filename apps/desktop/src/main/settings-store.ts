import { app } from "electron";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { DEFAULT_PROVIDERS } from "../../../../packages/model-hub/src/default-providers";
import type { ProviderConfig } from "../../../../packages/model-hub/src/types";

export interface DesktopSettings {
  providers: ProviderConfig[];
  theme: "midnight" | "graphite";
  defaultThinking: "low" | "medium" | "high" | "max";
  autoRefreshModels: boolean;
}

const defaults: DesktopSettings = {
  providers: DEFAULT_PROVIDERS.map(provider => ({ ...provider })),
  theme: "midnight",
  defaultThinking: "high",
  autoRefreshModels: true
};

export class SettingsStore {
  private readonly path = join(app.getPath("userData"), "settings.json");

  async load(): Promise<DesktopSettings> {
    try {
      const saved = JSON.parse(await readFile(this.path, "utf8")) as Partial<DesktopSettings>;
      const savedProviders = saved.providers ?? [];
      const providers = defaults.providers.map(base => {
        const savedProvider = savedProviders.find(item => item.id === base.id);
        return savedProvider ? { ...base, ...savedProvider } : { ...base };
      });
      return {
        ...defaults,
        ...saved,
        providers
      };
    } catch {
      return structuredClone(defaults);
    }
  }

  async save(settings: DesktopSettings): Promise<void> {
    await mkdir(app.getPath("userData"), { recursive: true });
    await writeFile(this.path, JSON.stringify(settings, null, 2), { mode: 0o600 });
  }
}