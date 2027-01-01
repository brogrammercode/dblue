import { expect, it, vi } from 'vitest';
import { RequestQueue } from './request-queue';

it('limits concurrent work and skips canceled waiting jobs', async () => {
  const queue = new RequestQueue(2);
  const signal = new AbortController().signal;
  const waiting = new AbortController();
  const cancel = vi.fn();
  let finish = () => {};
  const first = queue.run(() => new Promise<void>(resolve => { finish = resolve; }), signal);
  let finishSecond = () => {};
  const second = queue.run(() => new Promise<void>(resolve => { finishSecond = resolve; }), signal);
  const abandoned = queue.run(cancel, waiting.signal);
  const pending = vi.fn(async () => 'done');
  const third = queue.run(pending, signal);
  waiting.abort();
  await expect(abandoned).rejects.toBeDefined();
  expect(pending).not.toHaveBeenCalled();
  finish();
  expect(await third).toBe('done');
  finishSecond();
  await Promise.all([first, second]);
  expect(cancel).not.toHaveBeenCalled();
});
