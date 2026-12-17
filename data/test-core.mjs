// 核心逻辑自检：农历、起卦、排盘、体用生克
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const hex = require(join(root, 'hexagrams.js'));
globalThis.YI_HEX = hex.YI_HEX;
globalThis.YI_TRIGRAM_BITS = hex.YI_TRIGRAM_BITS;
const M = require(join(root, 'meihua-core.js'));

let failed = 0;
function check(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    failed++;
    console.log('✗ ' + name + '\n    got: ' + a + '\n    exp: ' + e);
  } else {
    console.log('✓ ' + name);
  }
}

function lunar(y, m, d) {
  const l = M.solarToLunar(y, m, d);
  return [l.year, l.month, l.day, l.isLeap];
}

/* ── 农历转换 ── */
check('1900-01-31 正月初一', lunar(1900, 1, 31), [1900, 1, 1, false]);
check('2000-02-05 正月初一', lunar(2000, 2, 5), [2000, 1, 1, false]);
check('2020-01-24 除夕', lunar(2020, 1, 24), [2019, 12, 30, false]);
check('2020-01-25 正月初一', lunar(2020, 1, 25), [2020, 1, 1, false]);
check('2023-01-21 除夕', lunar(2023, 1, 21), [2022, 12, 30, false]);
check('2023-01-22 正月初一', lunar(2023, 1, 22), [2023, 1, 1, false]);
check('2024-02-09 除夕', lunar(2024, 2, 9), [2023, 12, 30, false]);
check('2024-02-10 甲辰正月初一', lunar(2024, 2, 10), [2024, 1, 1, false]);
check('2024-09-17 中秋', lunar(2024, 9, 17), [2024, 8, 15, false]);
check('2025-01-28 除夕', lunar(2025, 1, 28), [2024, 12, 29, false]);
check('2025-01-29 乙巳正月初一', lunar(2025, 1, 29), [2025, 1, 1, false]);
check('2025-01-16 甲辰腊月十七', lunar(2025, 1, 16), [2024, 12, 17, false]);
check('2025-07-25 闰六月初一', lunar(2025, 7, 25), [2025, 6, 1, true]);
check('2025-10-06 中秋', lunar(2025, 10, 6), [2025, 8, 15, false]);
check('2025-12-21 冬至? 冬月初二', lunar(2025, 12, 21), [2025, 11, 2, false]);
check('2026-02-16 除夕', lunar(2026, 2, 16), [2025, 12, 29, false]);
check('2026-02-17 丙午正月初一', lunar(2026, 2, 17), [2026, 1, 1, false]);
check('2026-06-19 端午', lunar(2026, 6, 19), [2026, 5, 5, false]);
check('2026-09-25 中秋', lunar(2026, 9, 25), [2026, 8, 15, false]);
check('2033-12-22 闰冬月', lunar(2033, 12, 22), [2033, 11, 1, true]);
check('2034-02-19 甲寅正月初一', lunar(2034, 2, 19), [2034, 1, 1, false]);
check('2050-01-23 正月初一', lunar(2050, 1, 23), [2050, 1, 1, false]);
check('2100-02-09 正月初一', lunar(2100, 2, 9), [2100, 1, 1, false]);
check('2012-09-30 中秋', lunar(2012, 9, 30), [2012, 8, 15, false]);
check('2018-09-24 中秋', lunar(2018, 9, 24), [2018, 8, 15, false]);
check('2027-02-06 正月初一', lunar(2027, 2, 6), [2027, 1, 1, false]);
check('2028-01-26 正月初一', lunar(2028, 1, 26), [2028, 1, 1, false]);
check('2029-02-13 正月初一', lunar(2029, 2, 13), [2029, 1, 1, false]);
check('2030-02-03 正月初一', lunar(2030, 2, 3), [2030, 1, 1, false]);

/* ── 年干支与日期名 ── */
check('2024 甲辰', M.lunarInfoOf(2024, 2, 10).yearGZ + '/' + M.lunarInfoOf(2024, 2, 10).yearBranchNum, '甲辰/5');
check('2026 丙午', M.lunarInfoOf(2026, 12, 17).yearGZ + '/' + M.lunarInfoOf(2026, 12, 17).yearBranchNum, '丙午/7');
check('2026-01-15 仍是乙巳', M.lunarInfoOf(2026, 1, 15).yearGZ, '乙巳');
check('日名 1/10/11/20/21/30', [1, 10, 11, 20, 21, 29, 30].map((d) => M.dayName(d)), ['初一', '初十', '十一', '二十', '廿一', '廿九', '三十']);

/* ── 时辰 ── */
check('时辰 23→子1', M.hourBranch(23).name + M.hourBranch(23).num, '子1');
check('时辰 0→子1', M.hourBranch(0).name + M.hourBranch(0).num, '子1');
check('时辰 15→申9', M.hourBranch(15).name + M.hourBranch(15).num, '申9');
check('时辰 16→申9', M.hourBranch(16).name + M.hourBranch(16).num, '申9');
check('时辰 21→亥12', M.hourBranch(21).name + M.hourBranch(21).num, '亥12');
check('时辰 12→午7', M.hourBranch(12).name + M.hourBranch(12).num, '午7');

/* ── 经典卦例：观梅占 ── */
// 辰年十二月十七日申时：34÷8 余2 兑为上卦；43÷8 余3 离为下卦；43÷6 余1 初爻动 → 泽火革之泽山咸
const guanmei = M.castTime(new Date(2025, 0, 16, 16, 0)); // 农历甲辰年腊月十七 申时
check('观梅占 年月日时', [guanmei.lunar.year, guanmei.lunar.month, guanmei.lunar.day, guanmei.hourBranch.num], [2024, 12, 17, 9]);
check('观梅占 年支辰=5', guanmei.lunar.yearBranchNum, 5);
check('观梅占 本卦参数', [guanmei.upperNum, guanmei.lowerNum, guanmei.movingNum], [2, 3, 1]);
const gm = M.analyze(guanmei);
check('观梅占 本卦', gm.ben.name, '泽火革');
check('观梅占 互卦', gm.hu.name, '天风姤');
check('观梅占 变卦', gm.bian.name, '泽山咸');
check('观梅占 体用', [gm.ti.name, gm.yong.name, gm.bianYong.name], ['兑', '离', '艮']);
check('观梅占 生克', [gm.benRel.code, gm.huRel.code, gm.bianRel.code], ['yong-ke-ti', 'ti-ke-yong', 'yong-sheng-ti']);
console.log('  观梅占 评分=' + gm.score + ' → ' + gm.verdict.label + '（互卦 体=' + gm.huTi.name + ' 用=' + gm.huYong.name + '）');

/* ── 晚子时按次日 ── */
const zi = M.castTime(new Date(2026, 11, 17, 23, 30));
check('晚子时 日期进一天', [zi.lunar.month, zi.lunar.day, zi.hourBranch.name, zi.lateZi], [11, 10, '子', true]);

/* ── 动爻在上卦的体用 ── */
const up = M.castNumbers(1, 1, 4); // 乾为天，四爻动 → 变风天小畜
const upRes = M.analyze(up);
check('上卦动 本卦', upRes.ben.name, '乾为天');
check('上卦动 变卦', upRes.bian.name, '风天小畜');
check('上卦动 体用', [upRes.ti.name, upRes.yong.name, upRes.bianYong.name], ['乾', '乾', '巽']);
check('上卦动 互卦体用', [upRes.huTi.name, upRes.huYong.name, upRes.hu.name], ['乾', '乾', '乾为天']);
check('上卦动 动爻标签', upRes.movingTag, '九四');

/* ── 余数为 0 的处理 ── */
const zero = M.castNumbers(8, 16, null);
check('整除取坤/上六', [zero.upperNum, zero.lowerNum, zero.movingNum], [8, 8, 6]);
check('坤为地 变卦', M.analyze(zero).bian.name, '山地剥');
const z8 = M.castNumbers(8, 8, 8);
check('三数全整除 → 坤/坤/二爻', [z8.upperNum, z8.lowerNum, z8.movingNum], [8, 8, 2]);

/* ── 报数起卦 ── */
const num = M.castNumbers(12, 34, 5);
check('报数 12/34/5', [num.upperNum, num.lowerNum, num.movingNum], [4, 2, 5]);
const numRes = M.analyze(num);
check('报数 本卦', numRes.ben.name, '雷泽归妹');
check('报数 动爻标签', numRes.movingTag, '六五');
check('报数 steps 条数', num.steps.length, 3);

/* ── 字数起卦 ── */
check('cleanChars 去标点', M.cleanChars('观梅，占！').join(''), '观梅占');
const c1 = M.castChars('观梅', new Date(2026, 11, 17, 16, 0));
check('字占 观梅 2字', [c1.n, c1.upperHalf, c1.lowerHalf, c1.upperNum, c1.lowerNum, c1.movingNum], [2, 1, 1, 1, 1, 5]);
const c2 = M.castChars('今天天气不错吧', new Date(2026, 11, 17, 16, 0)); // 7 字 → 3/4
check('字占 7字 上少下多', [c2.n, c2.upperHalf, c2.lowerHalf, c2.upperNum, c2.lowerNum], [7, 3, 4, 3, 4]);
const c2r = M.analyze(c2);
console.log('  字占 7字：「今天天气不错吧」→ ' + c2.steps.map((s) => s.k + '：' + s.v).join(' | '));
console.log('  本卦 ' + c2r.ben.name + ' · 互 ' + c2r.hu.name + ' · 变 ' + c2r.bian.name + ' → ' + c2r.verdict.label);

/* ── 文本与卦辞 ── */
const reading = gm.reading;
check('解读 6 段', reading.length, 6);
check('quote 含动爻', gm.quotes.some((q) => q.tag === '动爻' && q.src.indexOf('初九') >= 0), true);
check('quote 动爻取辞', gm.quotes[1].text, gm.ben.lx[0].slice(gm.ben.lx[0].indexOf('：') + 1));
console.log('\n观梅占解读示例：');
gm.reading.forEach((p) => console.log('  [' + p.label + '] ' + p.text));

console.log('\n' + (failed ? '✗ 失败 ' + failed + ' 项' : '全部通过'));
process.exit(failed ? 1 : 0);
