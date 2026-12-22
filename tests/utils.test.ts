import assert from 'node:assert/strict';
import test from 'node:test';
import { formatRelativeTimeFa, toFaNum } from '../src/utils/format.ts';

test('toFaNum converts ASCII digits to Persian digits', () => {
  assert.equal(toFaNum(0), '۰');
  assert.equal(toFaNum(1405), '۱۴۰۵');
  assert.equal(toFaNum('2026-12-22'), '۲۰۲۶-۱۲-۲۲');
});

test('formatRelativeTimeFa formats recent timestamps in Persian', () => {
  const justNow = new Date(Date.now() - 20 * 1000).toISOString();
  assert.equal(formatRelativeTimeFa(justNow, '۳۰ آذر ۱۴۰۵'), 'لحظاتی پیش');

  const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
  assert.equal(formatRelativeTimeFa(twoHoursAgo, '۳۰ آذر ۱۴۰۵'), '۲ ساعت پیش');

  const yesterday = new Date(Date.now() - 26 * 3600 * 1000).toISOString();
  assert.equal(formatRelativeTimeFa(yesterday, '۳۰ آذر ۱۴۰۵'), 'دیروز');

  const oldDate = new Date(Date.now() - 20 * 86400 * 1000).toISOString();
  assert.equal(formatRelativeTimeFa(oldDate, '۱۰ آذر ۱۴۰۵'), '۱۰ آذر ۱۴۰۵');

  assert.equal(formatRelativeTimeFa('invalid-date', '۳۰ آذر ۱۴۰۵'), '۳۰ آذر ۱۴۰۵');
});
