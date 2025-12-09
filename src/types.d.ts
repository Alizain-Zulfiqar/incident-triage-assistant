/**
 * Type declarations for Cloudflare Workers environment
 */

declare global {
  interface Env {
    SESSION: DurableObjectNamespace;
    AI: Ai;
    REALTIME?: Service;
  }

  interface Ai {
    run(model: string, options: {
      messages: Array<{ role: string; content: string }>;
      max_tokens?: number;
      temperature?: number;
    }): Promise<{ response: string; [key: string]: any }>;
  }
}

// These are available in Cloudflare Workers runtime but TypeScript needs declarations
declare const ExecutionContext: any;
declare const WebSocketPair: any;

// DurableObjectState type
interface DurableObjectState {
  id: DurableObjectId;
  storage: DurableObjectStorage;
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
  waitUntil(promise: Promise<any>): void;
}

interface DurableObjectId {
  toString(): string;
  equals(other: DurableObjectId): boolean;
  name?: string;
}

interface DurableObjectStorage {
  get<T = unknown>(key: string, options?: { allowConcurrency?: boolean }): Promise<T | undefined>;
  get<T = unknown>(keys: string[], options?: { allowConcurrency?: boolean }): Promise<Map<string, T>>;
  list<T = unknown>(options?: { start?: string; end?: string; prefix?: string; reverse?: boolean; limit?: number; allowConcurrency?: boolean }): Promise<Map<string, T>>;
  put<T = unknown>(key: string, value: T, options?: { allowConcurrency?: boolean; allowUnconfirmed?: boolean }): Promise<void>;
  put<T = unknown>(entries: Record<string, T>, options?: { allowConcurrency?: boolean; allowUnconfirmed?: boolean }): Promise<void>;
  delete(key: string, options?: { allowConcurrency?: boolean }): Promise<boolean>;
  delete(keys: string[], options?: { allowConcurrency?: boolean }): Promise<number>;
  deleteAll(options?: { allowConcurrency?: boolean }): Promise<void>;
  transaction<T>(closure: (txn: DurableObjectTransaction) => Promise<T>): Promise<T>;
  sync(): Promise<void>;
  getAlarm(options?: { allowConcurrency?: boolean }): Promise<number | null>;
  setAlarm(scheduledTime: number | Date, options?: { allowConcurrency?: boolean }): Promise<void>;
  deleteAlarm(options?: { allowConcurrency?: boolean }): Promise<void>;
}

interface DurableObjectTransaction {
  get<T = unknown>(key: string): Promise<T | undefined>;
  get<T = unknown>(keys: string[]): Promise<Map<string, T>>;
  list<T = unknown>(options?: { start?: string; end?: string; prefix?: string; reverse?: boolean; limit?: number }): Promise<Map<string, T>>;
  put<T = unknown>(key: string, value: T): Promise<void>;
  put<T = unknown>(entries: Record<string, T>): Promise<void>;
  delete(key: string): Promise<boolean>;
  delete(keys: string[]): Promise<number>;
  deleteAll(): Promise<void>;
  rollback(): void;
}

export {};

