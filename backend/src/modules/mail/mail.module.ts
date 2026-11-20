import { Global, Module } from '@nestjs/common';

import { MailService } from './mail.service';

/** One mail channel for the whole backend: SMTP or the file outbox. */
@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
