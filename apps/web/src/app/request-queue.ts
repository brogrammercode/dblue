type Waiting = { priority: number; start: () => void; cancel: () => void };

export class RequestQueue {
  private running = 0;
  private waiting: Waiting[] = [];

  constructor(private readonly concurrency: number) {}

  run<T>(work: () => Promise<T>, signal: AbortSignal, priority = 0): Promise<T> {
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(signal.reason);
      const entry: Waiting = {
        priority,
        cancel: () => {
          this.waiting = this.waiting.filter(item => item !== entry);
          reject(signal.reason);
        },
        start: () => {
          signal.removeEventListener('abort', entry.cancel);
          this.running++;
          void Promise.resolve().then(work).then(resolve, reject).finally(() => {
            this.running--;
            this.drain();
          });
        },
      };
      signal.addEventListener('abort', entry.cancel, { once: true });
      this.waiting.push(entry);
      this.waiting.sort((left, right) => right.priority - left.priority);
      this.drain();
    });
  }

  private drain() {
    while (this.running < this.concurrency && this.waiting.length > 0) this.waiting.shift()?.start();
  }
}
