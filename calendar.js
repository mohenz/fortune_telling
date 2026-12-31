// Lunar conversion data follows korean-lunar-calendar 0.4.0 (KARI standard).
// Korean civil time is frozen from IANA Asia/Seoul (tzdata 2026.6).
// Solar terms are UTC epoch minutes generated with Astronomy Engine 2.1.19,
// with 2027 and 2028 updated from the Korea Astronomy and Space Science Institute:
// https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2027
// https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2028
import lunarMonths from './data/lunar.json' with { type: 'json' };
import kstTransitions from './data/kst-history.json' with { type: 'json' };
import solarTerms from './data/solar-terms.json' with { type: 'json' };

const MINUTES_PER_DAY = 1440;
const MS_PER_MINUTE = 60000;
const STEMS = [...'갑을병정무기경신임계'];
const BRANCHES = [...'자축인묘진사오미신유술해'];
const STEM_ELEMENTS = [...'목목화화토토금금수수'];
const BRANCH_ELEMENTS = [...'수토목목토화화토금금토수'];
const TERM_NAMES = ['소한', '입춘', '경칩', '청명', '입하', '망종', '소서', '입추', '백로', '한로', '입동', '대설'];
const FIRST_DATA_YEAR = 1919;
const LAST_LUNAR_YEAR = 2027;

// Lunar rows contain year, month, leap flag, Gregorian epoch day, and length.
const lunarByMonth = new Map(
  lunarMonths.map(([year, month, leap, firstDay, length]) =>
    [`${year}-${month}-${leap}`, { firstDay, length }],
  ),
);
const civilOffsets = [...new Set(kstTransitions.map(([, offset]) => offset))];
const termRecords = solarTerms.flatMap((months, index) =>
  months.map((utc, month) => ({ utc, month, year: FIRST_DATA_YEAR + index })),
);

function modulo(value, length) {
  return ((value % length) + length) % length;
}

function dateParts(epochDay) {
  const date = new Date(epochDay * MINUTES_PER_DAY * MS_PER_MINUTE);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function dateToEpochDay(year, month, day) {
  return Date.UTC(year, month - 1, day) / (MINUTES_PER_DAY * MS_PER_MINUTE);
}

export function hasLeapMonth(year, month) {
  return lunarByMonth.has(`${year}-${month}-1`);
}

export function getSolarTermStart(year, month) {
  const minute = solarTerms[year - FIRST_DATA_YEAR]?.[month - 1];
  if (minute === undefined) {
    throw new RangeError('절기 자료가 없는 연도 또는 달이에요.');
  }
  return new Date(minute * MS_PER_MINUTE).toISOString();
}

function toSolarDay({ calendar, year, month, day, leap }) {
  if (![year, month, day].every(Number.isInteger) || month < 1 || month > 12 || day < 1) {
    throw new Error('올바른 생일을 입력해 주세요. 예: 19900515');
  }
  if (calendar === 'lunar') {
    const lunar = lunarByMonth.get(`${year}-${month}-${Number(Boolean(leap))}`);
    if (year < FIRST_DATA_YEAR || year > LAST_LUNAR_YEAR) {
      throw new Error('1919년부터 2027년까지의 음력 생일을 입력해 주세요.');
    }
    if (!lunar || day > lunar.length) {
      throw new Error('음력 날짜와 윤달을 다시 확인해 주세요.');
    }
    return lunar.firstDay + day - 1;
  }
  if (calendar !== 'solar' || year < 1920 || year > FIRST_DATA_YEAR + solarTerms.length - 1) {
    throw new Error('1920년부터 2028년까지의 양력 생일을 입력해 주세요.');
  }
  const epochDay = dateToEpochDay(year, month, day);
  const back = dateParts(epochDay);
  if (back.year !== year || back.month !== month || back.day !== day) {
    throw new Error('올바른 생일을 입력해 주세요. 예: 19900515');
  }
  return epochDay;
}

function offsetAt(utcMinute) {
  const transition = kstTransitions.findLast(([start]) => start <= utcMinute);
  return transition?.[1] ?? 540;
}

function utcCandidates(civilMinute) {
  return civilOffsets
    .map((offset) => civilMinute - offset)
    .filter((utc) => utc + offsetAt(utc) === civilMinute)
    .sort((left, right) => left - right);
}

function pillar(stem, branch) {
  const stemName = STEMS[stem];
  const branchName = BRANCHES[branch];
  return { stem, branch, stemName, branchName, name: stemName + branchName };
}

function chart(lastTerm, civilDay, utcMinute) {
  const year = lastTerm.year - Number(lastTerm.month === 0);
  const yearStem = modulo(year - 4, 10);
  const monthIndex = modulo(lastTerm.month - 1, 12);
  const correctedMinute = utcMinute === null ? null : utcMinute + 510;
  // At 23:00 corrected time the next sexagenary day begins.
  const day = correctedMinute === null
    ? civilDay
    : Math.floor((correctedMinute + 60) / MINUTES_PER_DAY);
  const dayCycle = modulo(day + 2440588 + 49, 60);
  const hourBranch = correctedMinute === null
    ? null
    : Math.floor(modulo(correctedMinute + 60, MINUTES_PER_DAY) / 120);
  const pillars = {
    year: pillar(yearStem, modulo(year - 4, 12)),
    month: pillar((yearStem % 5 * 2 + 2 + monthIndex) % 10, (monthIndex + 2) % 12),
    day: pillar(dayCycle % 10, dayCycle % 12),
    hour: hourBranch === null ? null : pillar((dayCycle % 10 * 2 + hourBranch) % 10, hourBranch),
  };
  const elements = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  for (const item of Object.values(pillars)) {
    if (item === null) continue;
    elements[STEM_ELEMENTS[item.stem]]++;
    elements[BRANCH_ELEMENTS[item.branch]]++;
  }
  return { pillars, solar: dateParts(civilDay), elements };
}

function formatTime(civilMinute) {
  const dayMinute = modulo(civilMinute, MINUTES_PER_DAY);
  const hours = String(Math.floor(dayMinute / 60)).padStart(2, '0');
  return `${hours}시 ${String(dayMinute % 60).padStart(2, '0')}분`;
}

export function calculateSaju(input) {
  const solarDay = toSolarDay(input);
  const currentKoreanDay = Math.floor((Date.now() / MS_PER_MINUTE + 540) / MINUTES_PER_DAY);
  if (solarDay < dateToEpochDay(1920, 1, 1) || solarDay > currentKoreanDay) {
    throw new Error('1920년 1월 1일부터 오늘까지의 생일을 입력해 주세요.');
  }

  const civilMidnight = solarDay * MINUTES_PER_DAY;
  const { hour, minute } = input;
  if (hour == null && minute == null) {
    const sameDayTerm = termRecords.find(({ utc }) =>
      Math.floor((utc + offsetAt(utc)) / MINUTES_PER_DAY) === solarDay,
    );
    if (sameDayTerm && input.term !== 'before' && input.term !== 'after') {
      const name = TERM_NAMES[sameDayTerm.month];
      const time = formatTime(sameDayTerm.utc + offsetAt(sameDayTerm.utc));
      return {
        choice: {
          type: /** @type {const} */ ('term'),
          label: `태어난 날은 ${time}에 ${name}으로 바뀌는 날이에요.`,
          options: [{ value: 'before', label: '절기 시작 전' }, { value: 'after', label: '절기 시작 후' }],
        },
      };
    }
    const reference = sameDayTerm
      ? sameDayTerm.utc - Number(input.term === 'before')
      : civilMidnight + 720 - offsetAt(civilMidnight);
    return chart(termRecords.findLast(({ utc }) => utc <= reference), solarDay, null);
  }

  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error('태어난 시각을 다시 확인해 주세요. 모르면 몰라요를 선택해 주세요.');
  }
  const candidates = utcCandidates(civilMidnight + hour * 60 + minute);
  if (!candidates.length) {
    throw new Error('표준시가 바뀌어 건너뛴 시각이에요. 시각을 확인하거나 몰라요를 선택해 주세요.');
  }
  const possibilities = candidates.map((candidate) =>
    chart(termRecords.findLast(({ utc }) => utc <= candidate), solarDay, candidate),
  );
  if (possibilities.length === 2) {
    const [earlier, later] = possibilities;
    const different = Object.keys(earlier.pillars).some(
      (key) => earlier.pillars[key].name !== later.pillars[key].name,
    );
    if (different) {
      if (input.dst === 'earlier') return earlier;
      if (input.dst === 'later') return later;
      return {
        choice: {
          type: /** @type {const} */ ('dst'),
          label: '시간 제도가 바뀌어 같은 시각이 두 번 있었어요.',
          options: [
            { value: 'earlier', label: '시계를 돌리기 전' },
            { value: 'later', label: '시계를 돌린 후' },
          ],
        },
      };
    }
  }
  return possibilities[0];
}
