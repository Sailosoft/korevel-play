export function createPrefixedId(prefix: string): string {
  const globalCrypto = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (globalCrypto && typeof globalCrypto.randomUUID === "function") {
    return `${prefix}-${globalCrypto.randomUUID()}`;
  }
  const random = Math.floor(Math.random() * 0xffffffff).toString(16);
  const time = Date.now().toString(36);
  return `${prefix}-${time}-${random}`;
}

export function nowMs(): number {
  return Date.now();
}

export function randomSeed(): number {
  const globalCrypto = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (globalCrypto && typeof globalCrypto.getRandomValues === "function") {
    const values = new Uint32Array(1);
    globalCrypto.getRandomValues(values);
    return values[0] >>> 0;
  }
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}
