import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateSaju, hasLeapMonth } from './calendar.js';

const solar = (year, month, day, hour = null, minute = null, choices = {}) =>
  calculateSaju({ calendar: 'solar', year, month, day, hour, minute, ...choices });
const names = ({ pillars }) => Object.values(pillars).map((pillar) => pillar?.name);

const guideCases = [
  [[1990, 5, 15, 14, 30], ['경오', '신사', '경진', '계미']],
  [[1988, 7, 15, 0, 20], ['무진', '기미', '경오', '정해']],
  [[1960, 6, 1, 12, 0], ['경자', '신사', '경신', '임오']],
  [[1984, 2, 4, 23, 30], ['계해', '을축', '기사', '갑자']],
  [[1984, 2, 5, 0, 30], ['갑자', '병인', '기사', '갑자']],
  [[2000, 1, 1, 23, 20], ['기묘', '병자', '무오', '계해']],
  [[2000, 1, 1, 23, 40], ['기묘', '병자', '기미', '갑자']],
  [[1995, 12, 25, 1, 15], ['을해', '무자', '경인', '병자']],
  [[2026, 2, 4, 4, 50], ['을사', '기축', '기유', '병인']],
  [[2026, 2, 4, 5, 15], ['병오', '경인', '기유', '병인']],
];

for (const [input, expected] of guideCases) {
  test(`설계서 경계 사례 ${input.join('-')}`, () => {
    assert.deepEqual(names(solar(...input)), expected);
  });
}

test('절기 당일 출생 시각 미상인 경우 절기 전후를 선택한다', () => {
  assert.equal(solar(1984, 2, 5).choice.type, 'term');
  const earlier = solar(1984, 2, 5, null, null, { term: 'before' });
  const later = solar(1984, 2, 5, null, null, { term: 'after' });
  assert.deepEqual(names(earlier), ['계해', '을축', '기사', undefined]);
  assert.deepEqual(names(later), ['갑자', '병인', '기사', undefined]);
  assert.equal(Object.values(later.elements).reduce((sum, count) => sum + count), 6);
});

test('서머타임 중복 시각에서 결과가 다르면 앞뒤 시각을 선택한다', () => {
  assert.equal(solar(1988, 10, 9, 2, 20).choice.type, 'dst');
  const earlier = solar(1988, 10, 9, 2, 20, { dst: 'earlier' });
  const later = solar(1988, 10, 9, 2, 20, { dst: 'later' });
  assert.notEqual(earlier.pillars.hour.name, later.pillars.hour.name);
  assert.doesNotThrow(() => names(solar(1988, 10, 9, 2, 50)));
  assert.throws(() => solar(1988, 5, 8, 2, 30), /건너뛴/);
});

test('평달과 윤달을 구분하고 존재하지 않는 생일을 거절한다', () => {
  const input = { calendar: 'lunar', year: 2023, month: 2, day: 1, hour: null, minute: null };
  assert.equal(hasLeapMonth(2023, 2), true);
  assert.equal(hasLeapMonth(2023, 3), false);
  assert.deepEqual(calculateSaju(input).solar, { year: 2023, month: 2, day: 20 });
  assert.deepEqual(calculateSaju({ ...input, leap: true }).solar, { year: 2023, month: 3, day: 22 });
  assert.throws(() => calculateSaju({ ...input, month: 3, leap: true }), /윤달/);
  assert.throws(() => solar(2000, 2, 30), /생일/);
  assert.doesNotThrow(() => solar(1920, 1, 1));
  assert.throws(() => solar(1919, 12, 31), /1920년/);
});
