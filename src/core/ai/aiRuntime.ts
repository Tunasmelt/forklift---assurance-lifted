import { ForkLiftLogger } from '../logging';

interface SecretStorageLike {
  get(key: string): PromiseLike<string | undefined>;
  store(key: string, value: string): PromiseLike<void>;
  delete(key: string): PromiseLike<void>;
}

let secretStorageRef: SecretStorageLike | undefined;
let loggerRef: ForkLiftLogger | undefined;

export function initAIRuntime(secretStorage: SecretStorageLike, logger: ForkLiftLogger): void {
  secretStorageRef = secretStorage;
  loggerRef = logger;
}

export async function getSecret(name: string): Promise<string | undefined> {
  return secretStorageRef?.get(name);
}

export async function setSecret(name: string, value: string): Promise<void> {
  await secretStorageRef?.store(name, value);
}

export async function clearSecret(name: string): Promise<void> {
  await secretStorageRef?.delete(name);
}

export function getAILogger(): ForkLiftLogger | undefined {
  return loggerRef;
}
