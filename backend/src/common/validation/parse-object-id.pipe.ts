import { Injectable, PipeTransform } from '@nestjs/common';
import { parseObjectId } from './object-id';

/** Rejects a malformed ObjectId before Mongoose turns it into a CastError. */
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    return String(parseObjectId(value, 'id'));
  }
}
