/**
 * Generic zero-GC Object Pool (PRD 6.2.1).
 * Reuses PixiJS display objects, particles, damage numbers, and loot drops without frame spikes.
 */
export class ObjectPool<T> {
  private readonly free: T[] = [];
  private readonly factory: () => T;
  private readonly resetFn: (item: T) => void;

  constructor(factory: () => T, resetFn: (item: T) => void, prewarm = 0) {
    this.factory = factory;
    this.resetFn = resetFn;
    for (let i = 0; i < prewarm; i++) {
      this.free.push(this.factory());
    }
  }

  public acquire(): T {
    if (this.free.length > 0) {
      return this.free.pop()!;
    }
    return this.factory();
  }

  public release(item: T): void {
    this.resetFn(item);
    this.free.push(item);
  }

  public get pooledCount(): number {
    return this.free.length;
  }
}
