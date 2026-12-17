/*
 * 梅花心易 · 核心：农历转换、起卦推演与体用断卦。
 * 先天八卦数：乾一、兑二、离三、震四、巽五、坎六、艮七、坤八。
 * 起卦：时间起卦（年支 + 农历月 + 农历日 + 时辰）、报数起卦、字数起卦。
 * 断卦：动爻所在之卦为用，另一卦为体；本卦看现状，互卦看过程，变卦看结果，
 *       以体用五行生克为主，辅以月令旺衰。
 */
(function (root) {
  'use strict';

  const TRIGRAM_BITS = YI_TRIGRAM_BITS;
  const MAP = {};
  for (const h of YI_HEX) MAP[TRIGRAM_BITS[h.l] + TRIGRAM_BITS[h.u]] = h;

  /* ── 八卦 ── */

  const TRIGRAMS = {
    1: {
      num: 1, name: '乾', symbol: '☰', bits: '111', element: '金', nature: '天', image: '刚健',
      keywords: '刚健、领导、金玉、圆物、长辈',
      tiNote: '乾为天、为君、为父，主刚健果决。体卦得乾，问卦人多有主见、底气足，也容易偏强势、不肯低头。',
      yongNote: '用卦为乾，事象多与领导长辈、金玉财物、规矩体制，或需要拍板决断的事有关。'
    },
    2: {
      num: 2, name: '兑', symbol: '☱', bits: '110', element: '金', nature: '泽', image: '喜悦',
      keywords: '喜悦、口舌、少女、金属、欠缺',
      tiNote: '兑为泽、为少女、为口舌，主喜悦与沟通。体卦得兑，问卦人善言辞、重感受，也容易多思多虑。',
      yongNote: '用卦为兑，事象多与口舌商谈、娱乐聚会、少女、金属器物，或带点缺憾的事有关。'
    },
    3: {
      num: 3, name: '离', symbol: '☲', bits: '101', element: '火', nature: '火', image: '光明',
      keywords: '光明、文书、礼仪、火、眼目',
      tiNote: '离为火、为日、为文书，主光明与礼仪。体卦得离，问卦人重面子、有文采，情绪来得快，宜稳住心火。',
      yongNote: '用卦为离，事象多与文书证件、名声宣传、礼仪宴请、火电眼目或中女有关。'
    },
    4: {
      num: 4, name: '震', symbol: '☳', bits: '100', element: '木', nature: '雷', image: '奋动',
      keywords: '震动、长男、车马、声音、决断',
      tiNote: '震为雷、为动、为长男，主奋发与行动。体卦得震，问卦人干劲足、说动就动，但容易急躁。',
      yongNote: '用卦为震，事象多与突然变动、消息声响、车马出行、长男，或需要果断出手的事有关。'
    },
    5: {
      num: 5, name: '巽', symbol: '☴', bits: '011', element: '木', nature: '风', image: '顺入',
      keywords: '风、消息、文书、进退、柔顺',
      tiNote: '巽为风、为木、为长女，主顺入与消息。体卦得巽，问卦人处事灵活、善察言观色，但容易拿不定主意。',
      yongNote: '用卦为巽，事象多与消息传递、文书合同、风、长女、进退权衡或收益相关。'
    },
    6: {
      num: 6, name: '坎', symbol: '☵', bits: '010', element: '水', nature: '水', image: '险陷',
      keywords: '水、险阻、隐伏、智谋、酒食',
      tiNote: '坎为水、为险、为中男，主智谋与波折。体卦得坎，问卦人有心计、能扛事，但眼下心事较重，宜防暗礁。',
      yongNote: '用卦为坎，事象多与险阻变动、隐情暗流、水、酒食、中男，或需要动脑筋谋划的事有关。'
    },
    7: {
      num: 7, name: '艮', symbol: '☶', bits: '001', element: '土', nature: '山', image: '静止',
      keywords: '山、阻隔、止静、门阙、稳重',
      tiNote: '艮为山、为止、为少男，主稳重与停顿。体卦得艮，问卦人沉稳守成、心里有底，但容易原地踏步。',
      yongNote: '用卦为艮，事象多与阻隔停顿、门庭房产、山路田土、少男，或需要耐心等待的事有关。'
    },
    8: {
      num: 8, name: '坤', symbol: '☷', bits: '000', element: '土', nature: '地', image: '柔顺',
      keywords: '大地、柔顺、承载、田土、众人',
      tiNote: '坤为地、为母、为众，主柔顺承载。体卦得坤，问卦人踏实肯干、能容人，也容易操心受累。',
      yongNote: '用卦为坤，事象多与田土房产、大众事务、长辈母亲、布帛五谷，或需要协作承担的事有关。'
    }
  };

  const BY_BITS = {};
  for (const k of Object.keys(TRIGRAMS)) BY_BITS[TRIGRAMS[k].bits] = TRIGRAMS[k].num;

  const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

  /* ── 体用生克 ── */

  const STAGES = {
    ben: { name: '本卦', role: '现状' },
    hu: { name: '互卦', role: '过程' },
    bian: { name: '变卦', role: '结果' }
  };

  function relation(ti, yong) {
    if (ti === yong) {
      return {
        code: 'bihe', label: '体用比和', short: '比和 · 吉', tone: 'good', score: 1.5,
        desc: '体用同属一行，比和相助：彼此合拍、人和为贵，事情推进平顺。'
      };
    }
    if (SHENG[yong] === ti) {
      return {
        code: 'yong-sheng-ti', label: '用生体', short: '用生体 · 吉', tone: 'good', score: 2.5,
        desc: '用卦生体卦，是外来得助之象：有人帮衬、机会主动靠近，做事顺手，容易有进益。'
      };
    }
    if (KE[ti] === yong) {
      return {
        code: 'ti-ke-yong', label: '体克用', short: '体克用 · 吉（需费力）', tone: 'ok', score: 1.0,
        desc: '体卦克用卦，事在掌握之中：靠自己的本事能拿下来，只是要费些力气。'
      };
    }
    if (SHENG[ti] === yong) {
      return {
        code: 'ti-sheng-yong', label: '体生用', short: '体生用 · 耗', tone: 'warn', score: -0.5,
        desc: '体卦生用卦，自身之气外泄：付出多、回报慢，容易为他人或此事操劳，宜量力而行。'
      };
    }
    return {
      code: 'yong-ke-ti', label: '用克体', short: '用克体 · 凶', tone: 'bad', score: -2.0,
      desc: '用卦克体卦，外势压身：阻力明显，容易受制于人于事，不宜硬碰。'
    };
  }

  /* ── 月令旺衰 ── */

  const MONTH_SEASON = {
    1: { season: '春', ling: '木', label: '正月（寅月）', lingText: '春季木旺' },
    2: { season: '春', ling: '木', label: '二月（卯月）', lingText: '春季木旺' },
    3: { season: '季春', ling: '土', label: '三月（辰月）', lingText: '季春土旺' },
    4: { season: '夏', ling: '火', label: '四月（巳月）', lingText: '夏季火旺' },
    5: { season: '夏', ling: '火', label: '五月（午月）', lingText: '夏季火旺' },
    6: { season: '季夏', ling: '土', label: '六月（未月）', lingText: '季夏土旺' },
    7: { season: '秋', ling: '金', label: '七月（申月）', lingText: '秋季金旺' },
    8: { season: '秋', ling: '金', label: '八月（酉月）', lingText: '秋季金旺' },
    9: { season: '季秋', ling: '土', label: '九月（戌月）', lingText: '季秋土旺' },
    10: { season: '冬', ling: '水', label: '十月（亥月）', lingText: '冬季水旺' },
    11: { season: '冬', ling: '水', label: '冬月（子月）', lingText: '冬季水旺' },
    12: { season: '季冬', ling: '土', label: '腊月（丑月）', lingText: '季冬土旺' }
  };

  function seasonState(element, month) {
    const ms = MONTH_SEASON[month] || MONTH_SEASON[1];
    const L = ms.ling;
    let state, adj, desc;
    if (element === L) {
      state = '旺'; adj = 0.4;
      desc = '体卦属' + element + '，正逢' + ms.lingText + '，当令而旺，底气足、扛得住事。';
    } else if (SHENG[L] === element) {
      state = '相'; adj = 0.25;
      desc = '体卦属' + element + '，得' + ms.lingText + '相生，体气较旺，做事有助力。';
    } else if (SHENG[element] === L) {
      state = '休'; adj = -0.15;
      desc = '体卦属' + element + '，生助月令而泄气，体气偏弱，容易操劳。';
    } else if (KE[element] === L) {
      state = '囚'; adj = -0.3;
      desc = '体卦属' + element + '，克月令而受困，体气偏弱，行事宜量力。';
    } else {
      state = '死'; adj = -0.5;
      desc = '体卦属' + element + '，被月令所克，体气最弱，不宜硬撑。';
    }
    return {
      month: month, season: ms.season, ling: L, label: ms.label, lingText: ms.lingText,
      state: state, adj: adj, desc: desc, short: desc.split('，')[1]
    };
  }

  /* ── 综合评断 ── */

  const VERDICTS = [
    {
      code: 'ji', label: '吉', min: 4.0,
      text: '体用得助、卦气相扶，整体走势顺遂，可以积极推进。',
      advice: '看准了就着手去做，顺势而为；成事之后也别把话说满、把事做绝。'
    },
    {
      code: 'pianji', label: '偏吉', min: 1.5,
      text: '整体偏顺，虽有小波折，把握得当多半能成。',
      advice: '大方向可以往前走，细节上多留一分余地，遇到小阻碍不必气馁。'
    },
    {
      code: 'ping', label: '平', min: -0.1,
      text: '吉凶参半，成败更多取决于自身的把握与应对。',
      advice: '不宜冒进，也不必退缩；先把能掌控的部分做好，再顺势而动。'
    },
    {
      code: 'piannan', label: '偏难', min: -2.8,
      text: '阻力偏多，做起来比较费力，结果难一蹴而就。',
      advice: '放慢节奏、先稳住基本盘，少做无谓消耗，等条件变化再发力。'
    },
    {
      code: 'nan', label: '难', min: -Infinity,
      text: '体气受制明显，眼下不宜强求，勉强推进容易吃力不讨好。',
      advice: '宁可守静待时，保住底线、减少损耗；换个时机或换个方向再图。'
    }
  ];

  function verdictOf(score) {
    for (const v of VERDICTS) {
      if (score >= v.min) return v;
    }
    return VERDICTS[VERDICTS.length - 1];
  }

  function comboAdvice(benRel, huRel, bianRel) {
    const start = benRel.score > 0;
    const end = bianRel.score > 0;
    const mid = huRel.score > 0;
    if (start && end) {
      if (!mid) return '开头和结果都偏顺，只是中间过程会有些磨人，耐心熬过去便是。';
      return '本卦与变卦都来得助，前后呼应，可以放手推进；中间纵有小波折，也不碍大局。';
    }
    if (!start && end) {
      return '开头虽然有阻力，后势却逐渐转顺：先稳住，别在起步阶段就下结论，越往后越有转机。';
    }
    if (start && !end) {
      return '开局不错，后劲却容易走弱：趁着顺的时候把该定的定下来，及早留好退路，见好就收。';
    }
    if (mid) return '前后都偏吃力，中间纵有短暂转机，也别把一时的顺利当作定局。';
    return '前后都偏费力，中间也少助力：眼下宜守不宜攻，先保住基本盘。';
  }

  /* ── 爻位提示 ── */

  const POS_NAMES = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
  const POS_SHORT = ['初', '二', '三', '四', '五', '上'];

  const POSITION_ADVICE = [
    '初爻主事之始，根基未稳：开头宜稳，先把第一步走扎实，别急着要结果。',
    '二爻主自身处境，居中得位：守住本分、踏实去做，多半不会差。',
    '三爻居内外之交，进退易失据：这一步最容易反复，想清楚再动，别逞一时之快。',
    '四爻近尊位而多虑，事情牵连多：放低姿态、多沟通，别单打独斗。',
    '五爻主事之成，是关键位置：成败多在此处，走正道、稳住节奏，可望成事。',
    '上爻主事之终，物极则反：到了收尾阶段，见好就收，别硬撑到底。'
  ];

  function lineTag(i, bits) {
    const num = bits[i] === '1' ? '九' : '六';
    if (i === 0) return '初' + num;
    if (i === 5) return '上' + num;
    return num + POS_SHORT[i];
  }

  function yaoText(ly) {
    const k = ly.indexOf('：');
    return k >= 0 ? ly.slice(k + 1) : ly;
  }

  /* ── 农历（1900–2100） ── */

  const LUNAR_INFO = [
    0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2, // 1900-1909
    0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977, // 1910-1919
    0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970, // 1920-1929
    0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950, // 1930-1939
    0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557, // 1940-1949
    0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0, // 1950-1959
    0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0, // 1960-1969
    0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6, // 1970-1979
    0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570, // 1980-1989
    0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x055c0, 0x0ab60, 0x096d5, 0x092e0, // 1990-1999
    0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5, // 2000-2009
    0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930, // 2010-2019
    0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530, // 2020-2029
    0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45, // 2030-2039
    0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0, // 2040-2049
    0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06b20, 0x1a6c4, 0x0aae0, // 2050-2059
    0x092e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4, // 2060-2069
    0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0, // 2070-2079
    0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160, // 2080-2089
    0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252, // 2090-2099
    0x0d520 // 2100
  ];

  const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const LUNAR_MONTH_NAMES = ['', '正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月'];
  const DAY_DIGITS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function leapMonth(y) {
    return LUNAR_INFO[y - 1900] & 0xf;
  }

  function leapDays(y) {
    if (!leapMonth(y)) return 0;
    return LUNAR_INFO[y - 1900] & 0x10000 ? 30 : 29;
  }

  function monthDays(y, m) {
    return LUNAR_INFO[y - 1900] & (0x10000 >> m) ? 30 : 29;
  }

  function yearDays(y) {
    let sum = 348;
    for (let i = 0x8000; i > 0x8; i >>= 1) {
      if (LUNAR_INFO[y - 1900] & i) sum += 1;
    }
    return sum + leapDays(y);
  }

  function solarToLunar(y, m, d) {
    let offset = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 31)) / 86400000);
    let i, temp = 0;
    for (i = 1900; i < 2101 && offset > 0; i++) {
      temp = yearDays(i);
      offset -= temp;
    }
    if (offset < 0) {
      offset += temp;
      i--;
    }
    const year = i;
    const leap = leapMonth(year);
    let isLeap = false;
    for (i = 1; i < 13 && offset > 0; i++) {
      if (leap > 0 && i === leap + 1 && !isLeap) {
        --i;
        isLeap = true;
        temp = leapDays(year);
      } else {
        temp = monthDays(year, i);
      }
      if (isLeap && i === leap + 1) isLeap = false;
      offset -= temp;
    }
    if (offset === 0 && leap > 0 && i === leap + 1) {
      if (isLeap) {
        isLeap = false;
      } else {
        isLeap = true;
        --i;
      }
    }
    if (offset < 0) {
      offset += temp;
      --i;
    }
    return { year: year, month: i, day: offset + 1, isLeap: isLeap };
  }

  function dayName(d) {
    if (d === 10) return '初十';
    if (d === 20) return '二十';
    if (d === 30) return '三十';
    const tens = ['初', '十', '廿'];
    return tens[Math.floor(d / 10)] + DAY_DIGITS[(d % 10) - 1];
  }

  function lunarInfoOf(y, m, d) {
    const l = solarToLunar(y, m, d);
    const yIdx = mod(l.year - 4, 12);
    const gz = GAN[mod(l.year - 4, 10)] + ZHI[yIdx];
    const monthName = (l.isLeap ? '闰' : '') + LUNAR_MONTH_NAMES[l.month];
    return {
      year: l.year,
      month: l.month,
      day: l.day,
      isLeap: l.isLeap,
      yearGZ: gz,
      yearBranchIdx: yIdx,
      yearBranch: ZHI[yIdx],
      yearBranchNum: yIdx + 1,
      monthName: monthName,
      dayName: dayName(l.day),
      text: gz + '年 ' + monthName + dayName(l.day)
    };
  }

  /* ── 时辰 ── */

  function hourBranch(hour) {
    const idx = Math.floor(((hour + 1) % 24) / 2);
    return { idx: idx, name: ZHI[idx], num: idx + 1 };
  }

  /* ── 起卦辅助 ── */

  function trigramOf(num) {
    return TRIGRAMS[num];
  }

  function rem8(n) {
    const r = n % 8;
    return { rem: r, num: r || 8 };
  }

  function rem6(n) {
    const r = n % 6;
    return { rem: r, num: r || 6 };
  }

  function divText(expr, divisor, result) {
    return expr + ' ÷ ' + divisor + ' ' + (result.rem === 0 ? '整除' : '余 ' + result.rem) + ' → ' + trigramOf(result.num).name + '（' + result.num + '）';
  }

  function movingLabel(m) {
    return POS_NAMES[m - 1] + '动';
  }

  function cleanChars(text) {
    const noise = /[\s\u3000，。、；：？！“”‘’（）《》〈〉【】「」『』…—·,.;:?!"'()\[\]{}<>\/\\|~`@#$%^&*_+=\-]/g;
    return Array.from(String(text || '').replace(noise, ''));
  }

  /* ── 三种起卦法 ── */

  function castTime(date) {
    const src = date instanceof Date ? date : new Date(date);
    const hour = src.getHours();
    // 晚子时（23:00–23:59）按次日子时论，农历日期进一天
    const base = new Date(src.getFullYear(), src.getMonth(), src.getDate());
    const lateZi = hour === 23;
    if (lateZi) base.setDate(base.getDate() + 1);
    const lunar = lunarInfoOf(base.getFullYear(), base.getMonth() + 1, base.getDate());
    const hb = hourBranch(hour);
    const y = lunar.yearBranchNum;
    const m = lunar.month;
    const d = lunar.day;
    const h = hb.num;
    const sum1 = y + m + d;
    const sum2 = sum1 + h;
    const u = rem8(sum1);
    const l = rem8(sum2);
    const mv = rem6(sum2);
    const steps = [
      { k: '年支', v: lunar.yearGZ + '年，' + lunar.yearBranch + ' = ' + y },
      { k: '月日', v: '农历' + lunar.monthName + lunar.dayName + '，' + m + ' 月 ' + d + ' 日' },
      { k: '时辰', v: hb.name + '时 = ' + h + (lateZi ? '（晚子时按次日论）' : '') },
      { k: '上卦', v: divText('（' + y + ' + ' + m + ' + ' + d + '）= ' + sum1, 8, u) },
      { k: '下卦', v: divText(sum1 + ' + ' + h + ' = ' + sum2, 8, l) },
      { k: '动爻', v: sum2 + ' ÷ 6 ' + (mv.rem === 0 ? '整除' : '余 ' + mv.rem) + ' → ' + movingLabel(mv.num) }
    ];
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return {
      method: 'time',
      at: src.toISOString(),
      lunarMonth: m,
      lunar: lunar,
      hourBranch: hb,
      lateZi: lateZi,
      sum1: sum1,
      sum2: sum2,
      upperNum: u.num,
      lowerNum: l.num,
      movingNum: mv.num,
      headline: lunar.text + ' · ' + hb.name + '时',
      detail: src.getFullYear() + '-' + pad(src.getMonth() + 1) + '-' + pad(src.getDate()) + ' ' + pad(hour) + ':' + pad(src.getMinutes()),
      steps: steps,
      inputs: { y: y, m: m, d: d, h: h }
    };
  }

  function castNumbers(a, b, c, when) {
    const whenDate = when instanceof Date ? when : new Date(when || Date.now());
    const lunarMonth = solarToLunar(whenDate.getFullYear(), whenDate.getMonth() + 1, whenDate.getDate()).month;
    const u = rem8(a);
    const l = rem8(b);
    const three = c != null;
    const mv = rem6(three ? c : a + b);
    const names = [a, b];
    if (three) names.push(c);
    const steps = [
      { k: '上卦', v: divText(String(a), 8, u) },
      { k: '下卦', v: divText(String(b), 8, l) },
      {
        k: '动爻',
        v: three
          ? String(c) + ' ÷ 6 ' + (mv.rem === 0 ? '整除' : '余 ' + mv.rem) + ' → ' + movingLabel(mv.num)
          : a + ' + ' + b + ' = ' + (a + b) + '，' + (a + b) + ' ÷ 6 ' + (mv.rem === 0 ? '整除' : '余 ' + mv.rem) + ' → ' + movingLabel(mv.num)
      }
    ];
    return {
      method: 'numbers',
      at: whenDate.toISOString(),
      lunarMonth: lunarMonth,
      a: a,
      b: b,
      c: three ? c : null,
      sum: a + b,
      upperNum: u.num,
      lowerNum: l.num,
      movingNum: mv.num,
      headline: (three ? '三数起卦 · ' : '两数起卦 · ') + names.join(' · '),
      detail: '报数 ' + names.join('、'),
      steps: steps,
      inputs: { a: a, b: b, c: three ? c : null }
    };
  }

  function castChars(text, when) {
    const whenDate = when instanceof Date ? when : new Date(when || Date.now());
    const clean = cleanChars(text).join('');
    const n = clean.length;
    const upperHalf = Math.floor(n / 2);
    const lowerHalf = n - upperHalf;
    const u = rem8(upperHalf);
    const l = rem8(lowerHalf);
    const hb = hourBranch(whenDate.getHours());
    const total = n + hb.num;
    const mv = rem6(total);
    const lunarMonth = solarToLunar(whenDate.getFullYear(), whenDate.getMonth() + 1, whenDate.getDate()).month;
    const steps = [
      { k: '字数', v: '「' + clean + '」共 ' + n + ' 字，上取 ' + upperHalf + ' 字、下取 ' + lowerHalf + ' 字' },
      { k: '上卦', v: divText(String(upperHalf), 8, u) },
      { k: '下卦', v: divText(String(lowerHalf), 8, l) },
      { k: '动爻', v: n + ' + ' + hb.name + '时（' + hb.num + '）= ' + total + '，' + total + ' ÷ 6 ' + (mv.rem === 0 ? '整除' : '余 ' + mv.rem) + ' → ' + movingLabel(mv.num) }
    ];
    return {
      method: 'chars',
      at: whenDate.toISOString(),
      lunarMonth: lunarMonth,
      text: clean,
      n: n,
      upperHalf: upperHalf,
      lowerHalf: lowerHalf,
      hourBranch: hb,
      total: total,
      upperNum: u.num,
      lowerNum: l.num,
      movingNum: mv.num,
      headline: '字占 · 「' + clean + '」共 ' + n + ' 字',
      detail: '共 ' + n + ' 字 · ' + hb.name + '时动',
      steps: steps,
      inputs: { text: clean, hourNum: hb.num }
    };
  }

  /* ── 排盘与断卦 ── */

  function analyze(cast) {
    const upper = TRIGRAMS[cast.upperNum];
    const lower = TRIGRAMS[cast.lowerNum];
    const movingNum = cast.movingNum;
    const movingIdx = movingNum - 1;

    // 六爻自下而上：下卦三爻 + 上卦三爻
    const benBits = lower.bits + upper.bits;
    const ben = MAP[benBits];

    // 互卦：二三四爻为下互，三四五爻为上互
    const huLowerBits = benBits[1] + benBits[2] + benBits[3];
    const huUpperBits = benBits[2] + benBits[3] + benBits[4];
    const huLower = TRIGRAMS[BY_BITS[huLowerBits]];
    const huUpper = TRIGRAMS[BY_BITS[huUpperBits]];
    const hu = MAP[huLowerBits + huUpperBits];

    // 变卦：动爻阴阳互变
    const arr = benBits.split('');
    arr[movingIdx] = arr[movingIdx] === '1' ? '0' : '1';
    const bianBits = arr.join('');
    const bian = MAP[bianBits];

    // 体用：动爻在下卦则下卦为用、上卦为体；动爻在上卦则上卦为用、下卦为体
    const movingInLower = movingNum <= 3;
    const ti = movingInLower ? upper : lower;
    const yong = movingInLower ? lower : upper;
    const bianYong = TRIGRAMS[BY_BITS[movingInLower ? bianBits.slice(0, 3) : bianBits.slice(3, 6)]];
    const huTi = movingInLower ? huUpper : huLower;
    const huYong = movingInLower ? huLower : huUpper;

    const benRel = relation(ti.element, yong.element);
    const huRel = relation(huTi.element, huYong.element);
    const bianRel = relation(ti.element, bianYong.element);

    const season = seasonState(ti.element, cast.lunarMonth || 1);
    const score = benRel.score * 1.0 + huRel.score * 0.6 + bianRel.score * 1.2 + season.adj;
    const verdict = verdictOf(score);

    const movingTag = lineTag(movingIdx, benBits);
    const combo = comboAdvice(benRel, huRel, bianRel);

    const quotes = [
      { src: '本卦 · ' + ben.name + ' · 卦辞', text: ben.jud, tag: '' },
      { src: '动爻 · ' + ben.name + ' · ' + movingTag, text: yaoText(ben.lx[movingIdx]), tag: '动爻' },
      { src: '互卦 · ' + hu.name + ' · 卦辞', text: hu.jud, tag: '' },
      { src: '变卦 · ' + bian.name + ' · 卦辞', text: bian.jud, tag: '' }
    ];

    const res = {
      cast: cast,
      upper: upper,
      lower: lower,
      ben: ben,
      hu: hu,
      bian: bian,
      benBits: benBits,
      huBits: huLowerBits + huUpperBits,
      bianBits: bianBits,
      huLower: huLower,
      huUpper: huUpper,
      movingNum: movingNum,
      movingIdx: movingIdx,
      movingInLower: movingInLower,
      movingTag: movingTag,
      movingName: POS_NAMES[movingIdx],
      ti: ti,
      yong: yong,
      huTi: huTi,
      huYong: huYong,
      bianYong: bianYong,
      benRel: benRel,
      huRel: huRel,
      bianRel: bianRel,
      season: season,
      score: Math.round(score * 100) / 100,
      verdict: verdict,
      combo: combo,
      quotes: quotes,
      stages: [
        { key: 'ben', name: '本卦', role: '现状', hex: ben, bits: benBits, ti: ti, yong: yong, rel: benRel, tiLabel: movingInLower ? '上卦' : '下卦', yongLabel: movingInLower ? '下卦' : '上卦' },
        { key: 'hu', name: '互卦', role: '过程', hex: hu, bits: huLowerBits + huUpperBits, ti: huTi, yong: huYong, rel: huRel, tiLabel: movingInLower ? '上互' : '下互', yongLabel: movingInLower ? '下互' : '上互' },
        { key: 'bian', name: '变卦', role: '结果', hex: bian, bits: bianBits, ti: ti, yong: bianYong, rel: bianRel, tiLabel: movingInLower ? '上卦' : '下卦', yongLabel: movingInLower ? '下卦（变）' : '上卦（变）' }
      ]
    };

    res.reading = buildReading(res);
    return res;
  }

  function buildReading(res) {
    const ben = res.ben;
    const hu = res.hu;
    const bian = res.bian;
    const ti = res.ti;
    const yong = res.yong;
    const bY = res.bianYong;

    const now =
      '本卦' + ben.name + '（' + res.upper.name + '上' + res.lower.name + '下）：' +
      ti.name + '（' + ti.element + '）为体，' + yong.name + '（' + yong.element + '）为用，' + res.benRel.label + '。' +
      res.benRel.desc + ' ' + yong.yongNote;

    const mid =
      '互卦' + hu.name + '由本卦中间四爻交互而成，主事情的中间过程。互卦以' +
      res.huTi.name + '（' + res.huTi.element + '）为体、' + res.huYong.name + '（' + res.huYong.element + '）为用，' +
      res.huRel.label + '。' + res.huRel.desc;

    const end =
      res.movingName + '发动，' + yong.name + '卦变为' + bY.name + '卦，得变卦' + bian.name + '，主事情的最终走向。变卦仍以' +
      ti.name + '（' + ti.element + '）为体、' + bY.name + '（' + bY.element + '）为用，' + res.bianRel.label + '。' + res.bianRel.desc;

    const self =
      '体卦为' + ti.name + '，' + ti.tiNote + ' 起卦时值农历' + res.season.label + '，' + res.season.lingText + '，' + res.season.desc;

    const whole =
      '综合本卦、互卦、变卦的体用生克，此卦评为「' + res.verdict.label + '」。' + res.verdict.text + res.combo;

    const guide =
      '动爻落在' + res.movingName + '，' + POSITION_ADVICE[res.movingIdx] + ' ' + res.verdict.advice;

    return [
      { key: 'whole', label: '总断', text: whole },
      { key: 'now', label: '现状 · 本卦', text: now },
      { key: 'mid', label: '过程 · 互卦', text: mid },
      { key: 'end', label: '结果 · 变卦', text: end },
      { key: 'self', label: '自身 · 体卦', text: self },
      { key: 'guide', label: '动爻 · 建议', text: guide }
    ];
  }

  /* ── 校验（读取历史记录用） ── */

  function validCast(c) {
    if (!c || typeof c !== 'object') return false;
    if (['time', 'numbers', 'chars'].indexOf(c.method) === -1) return false;
    if (!(c.upperNum >= 1 && c.upperNum <= 8)) return false;
    if (!(c.lowerNum >= 1 && c.lowerNum <= 8)) return false;
    if (!(c.movingNum >= 1 && c.movingNum <= 6)) return false;
    if (!(c.lunarMonth >= 1 && c.lunarMonth <= 12)) return false;
    if (!Array.isArray(c.steps)) return false;
    return true;
  }

  const METHOD_NAMES = { time: '时间起卦', numbers: '报数起卦', chars: '字数起卦' };

  function castTitle(cast) {
    return METHOD_NAMES[cast.method] || '起卦';
  }

  const API = {
    TRIGRAMS: TRIGRAMS,
    MAP: MAP,
    METHOD_NAMES: METHOD_NAMES,
    POS_NAMES: POS_NAMES,
    POSITION_ADVICE: POSITION_ADVICE,
    VERDICTS: VERDICTS,
    STAGES: STAGES,
    solarToLunar: solarToLunar,
    lunarInfoOf: lunarInfoOf,
    hourBranch: hourBranch,
    dayName: dayName,
    castTime: castTime,
    castNumbers: castNumbers,
    castChars: castChars,
    cleanChars: cleanChars,
    analyze: analyze,
    relation: relation,
    seasonState: seasonState,
    lineTag: lineTag,
    yaoText: yaoText,
    movingLabel: movingLabel,
    castTitle: castTitle,
    validCast: validCast
  };

  root.MEIHUA = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
