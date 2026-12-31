import copy from './data/fortune-2027.json' with { type: 'json' };
import monthlyCopy from './data/monthly-2027.json' with { type: 'json' };
import { getSolarTermStart } from './calendar.js';

const areaTitles = ['돈', '일·공부', '사람', '생활'];
const dayBranchRelationship = [4, 2, 5, 1, 5, 5, 0, 5, 5, 5, 3, 1];

// Index 0 is 갑 for stems and 자 for branches. The fortune year begins at 입춘.
const months = [
  [2, 8, 2],
  [3, 9, 3],
  [4, 0, 4],
  [5, 1, 5],
  [6, 2, 6],
  [7, 3, 7],
  [8, 4, 8],
  [9, 5, 9],
  [10, 6, 10],
  [11, 7, 11],
  [12, 8, 0],
  [1, 9, 1],
];

const sixUnions = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
const trines = [[8, 0, 4], [11, 3, 7], [2, 6, 10], [5, 9, 1]];
const penalties = [[2, 5, 8], [1, 7, 10], [0, 3]];
const selfPenalties = [4, 6, 9, 11];
const harms = [[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]];

function monthlyLabel(day, month) {
  const matches = (groups) => groups.some((group) => group.includes(day) && group.includes(month));

  if (Math.abs(day - month) === 6) return '천천히 가는 달';
  if (day !== month && (matches(sixUnions) || matches(trines))) return '힘이 나는 달';
  if (day !== month && (matches(penalties) || matches(harms))) return '천천히 가는 달';
  if (day === month && selfPenalties.includes(day)) return '천천히 가는 달';
  return '평소 같은 달';
}

function stemRelationship(day, month) {
  // The copy follows element order (same, output, wealth, authority, resource).
  // Within each element the same polarity comes first.
  const elementOffset = (Math.floor(month / 2) - Math.floor(day / 2) + 5) % 5;
  const oppositePolarity = (day + month) % 2;
  return elementOffset * 2 + oppositePolarity;
}

export function getFortune({ pillars, elements }) {
  const { stem, branch } = pillars.day;
  const fireEarth = (elements.화 + elements.토) / Object.values(elements).reduce((sum, count) => sum + count, 0);
  const annual = copy.annual[stem][fireEarth < 0.3 ? 0 : fireEarth > 0.55 ? 2 : 1];

  return {
    headline: copy.headlines[dayBranchRelationship[branch]],
    summary: annual.summary,
    caution: annual.caution,
    areas: areaTitles.map((title, index) => ({ title, text: copy.areas[index][stem] })),
    months: months.map(([month, monthStem, monthBranch]) => {
      const label = monthlyLabel(branch, monthBranch);
      const year = month === 1 ? 2028 : 2027;
      const title = `${year === 2028 ? '2028년 ' : ''}${month}월 · ${label}`;
      const startsAt = getSolarTermStart(year, month);
      return { title, label, month, startsAt, text: copy.monthly[stemRelationship(stem, monthStem)], ...monthlyCopy[month] };
    }),
  };
}
