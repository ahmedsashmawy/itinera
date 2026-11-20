import { ConfigService } from '@nestjs/config';
import { MongooseModuleOptions } from '@nestjs/mongoose';

/** One connection factory for the app and the seed script. */
export function mongooseOptions(config: ConfigService): MongooseModuleOptions {
  return {
    uri: config.getOrThrow<string>('MONGODB_URI'),
    dbName: config.getOrThrow<string>('MONGODB_DB'),
    autoIndex: true,
    serverSelectionTimeoutMS: 15_000,
  };
}