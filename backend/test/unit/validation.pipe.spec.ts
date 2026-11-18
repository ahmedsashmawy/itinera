import 'reflect-metadata';
import { IsOptional, IsString } from 'class-validator';
import { AppValidationPipe } from '../../src/common/validation/app-validation.pipe';
import { ParseObjectIdPipe } from '../../src/common/validation/parse-object-id.pipe';
import { PageQueryDto } from '../../src/common/pagination/pagination';

class SampleBodyDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  note?: string;
}

describe('AppValidationPipe & ParseObjectIdPipe', () => {
  const pipe = new AppValidationPipe();
  const objectIdPipe = new ParseObjectIdPipe();

  it('rejects unknown body fields with VALIDATION_FAILED', async () => {
    await expect(
      pipe.transform(
        { name: 'Cairo', extraField: 'forbidden' },
        { type: 'body', metatype: SampleBodyDto },
      ),
    ).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      details: expect.arrayContaining([
        expect.objectContaining({ field: 'extraField' }),
      ]),
    });
  });

  it('ignores unknown query parameters while validating declared query fields', async () => {
    const transformed = await pipe.transform(
      { page: '2', limit: '999', unknownFilter: 'abc' },
      { type: 'query', metatype: PageQueryDto },
    );
    expect(transformed).toEqual({ page: 2 });

    await expect(
      pipe.transform({ page: '0' }, { type: 'query', metatype: PageQueryDto }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      details: expect.arrayContaining([expect.objectContaining({ field: 'page' })]),
    });
  });

  it('validates 24-character hex ObjectIds in ParseObjectIdPipe', () => {
    const valid = '6751f2a6b3c4d5e6f7a8b9c0';
    expect(objectIdPipe.transform(valid)).toBe(valid);
    expect(() => objectIdPipe.transform('not-an-id')).toThrow(/not valid/);
    expect(() => objectIdPipe.transform('123456789012')).toThrow(/not valid/);
  });
});
