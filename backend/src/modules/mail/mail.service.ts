import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import nodemailer, { Transporter } from 'nodemailer';

import { Env } from '../../config/env';

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
}

/** SMTP when MAIL_HOST is set, otherwise a file outbox under backend/tmp/outbox. */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private smtp?: Transporter;

  constructor(private readonly config: ConfigService<Env>) {}

  get usesSmtp(): boolean {
    return Boolean(this.config.get<string>('MAIL_HOST'));
  }

  get outboxDirectory(): string {
    return join(process.cwd(), 'tmp', 'outbox');
  }

  async send(mail: OutgoingMail): Promise<void> {
    if (!mail.to) throw new Error('Mail recipient is empty');

    if (!this.usesSmtp) {
      await this.writeToOutbox(mail);
      return;
    }

    const info = await this.smtpTransport().sendMail({
      from: this.from(),
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
    });
    this.logger.debug(`SMTP accepted "${mail.subject}" for ${mail.to}: ${info.messageId}`);
  }

  private from(): string {
    return this.config.get<string>('MAIL_FROM') ?? 'no-reply@travel-booking.test';
  }

  private smtpTransport(): Transporter {
    if (!this.smtp) {
      this.smtp = nodemailer.createTransport({
        host: this.config.get<string>('MAIL_HOST'),
        port: this.config.get<number>('MAIL_PORT') ?? 587,
        secure: (this.config.get<number>('MAIL_PORT') ?? 587) === 465,
        auth: this.config.get<string>('MAIL_USER')
          ? {
              user: this.config.get<string>('MAIL_USER'),
              pass: this.config.get<string>('MAIL_PASS'),
            }
          : undefined,
      });
    }
    return this.smtp;
  }

  private async writeToOutbox(mail: OutgoingMail): Promise<void> {
    const directory = this.outboxDirectory;
    await mkdir(directory, { recursive: true });
    const recipient = mail.to.replace(/[^a-zA-Z0-9._@-]/g, '_');
    const file = join(directory, `${Date.now()}-${randomBytes(3).toString('hex')}-${recipient}.txt`);
    const body = [
      `Date: ${new Date().toISOString()}`,
      `From: ${this.from()}`,
      `To: ${mail.to}`,
      `Subject: ${mail.subject}`,
      '',
      mail.text,
      '',
    ].join('\n');
    await writeFile(file, body, 'utf8');
  }
}
