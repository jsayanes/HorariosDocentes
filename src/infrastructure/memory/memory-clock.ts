import type { Clock } from "@/domain/shared/clock";

export class MemoryClock implements Clock {
  constructor(private current: Date) {}

  now(): Date {
    return new Date(this.current.getTime());
  }

  set(value: Date): void {
    this.current = new Date(value.getTime());
  }
}
