import { parseCsv } from '../../src/seed/seed.service';

describe('CSV seeding input (PLAN.md section 3)', () => {
  it('strips a BOM and CR, and keeps non-ASCII names', () => {
    const rows = parseCsv('\uFEFFattraction_id,name,city_id\r\natt-8,Römerberg,frankfurt\r\n');
    expect(rows).toEqual([{ attraction_id: 'att-8', name: 'Römerberg', city_id: 'frankfurt' }]);
  });

  it('reads quoted fields containing commas and escaped quotes', () => {
    const rows = parseCsv('code,name,currency\nUS,"Washington, ""DC""",USD\n');
    expect(rows).toEqual([{ code: 'US', name: 'Washington, "DC"', currency: 'USD' }]);
  });

  it('ignores blank trailing lines', () => {
    const rows = parseCsv('a,b\n1,2\n\n');
    expect(rows).toHaveLength(1);
  });
});