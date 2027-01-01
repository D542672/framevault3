import { PornhubAdapter } from './adapters/pornhubAdapter';
import { XVideosAdapter } from './adapters/xvideosAdapter';
import type { SourceDefinition, WebsiteAdapter } from './types';

/**
 * Central extensible registry for website adapters.
 * Register new sources here without changing routes or UI components.
 */
class AdapterRegistry {
  private readonly adapters = new Map<string, WebsiteAdapter>();

  register(adapter: WebsiteAdapter): void {
    this.adapters.set(adapter.definition.id, adapter);
  }

  get(sourceId: string): WebsiteAdapter | undefined {
    return this.adapters.get(sourceId.trim().toLowerCase());
  }

  listDefinitions(): SourceDefinition[] {
    return Array.from(this.adapters.values()).map((a) => a.definition);
  }

  listAll(): WebsiteAdapter[] {
    return Array.from(this.adapters.values());
  }

  getAllAllowedHosts(): string[] {
    return Array.from(
      new Set(
        this.listDefinitions().flatMap((d) => d.allowedHosts),
      ),
    );
  }
}

export const adapterRegistry = new AdapterRegistry();
adapterRegistry.register(new PornhubAdapter());
adapterRegistry.register(new XVideosAdapter());
