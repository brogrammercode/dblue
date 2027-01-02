import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createTransport } from 'nodemailer';
import { describe, expect, it } from 'vitest';
import { notificationHtml } from '../../src/modules/notifications/delivery';

describe('notification email', () => {
  it('renders the checked-in document as a single HTML MIME part', async () => {
    const template = readFileSync(resolve('src/modules/notifications/templates/update.html'), 'utf8');
    const html = notificationHtml(template, 'https://web.example.test');
    const result = await createTransport({ streamTransport: true, buffer: true }).sendMail({
      from: 'sender@example.test', to: 'recipient@example.test', subject: 'Dblue update', html,
    });
    expect(html).toMatch(/^<!doctype html>/i);
    expect(html).toContain('https://web.example.test/inbox');
    expect(html).not.toContain('{{INBOX_URL}}');
    const mime = result.message.toString();
    expect(mime).toMatch(/Content-Type: text\/html/i);
    expect(mime).not.toMatch(/text\/plain|multipart\/alternative/i);
  });
});
