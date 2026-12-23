// 모양 명칭: 같은 크리스탈도 자란 모양이나 다듬은 모양에 따라 부르는 이름이 다르다.
window.GS = window.GS || {};
{
  // [이름, 설명]. 번호는 cpp/gemgen.cpp의 습성(habit) 번호와 같다. 40번 이후는 셰이더가 만드는 모양.
  GS.FORMS = {
    0: ['클러스터', '한 바탕에서 여러 결정이 함께 자랐어요'], 1: ['포인트', '한쪽 끝이 뾰족하게 자란 결정이에요'], 2: ['더블 터미네이티드', '양쪽 끝이 모두 뾰족해요'],
    3: ['러프', '캐낸 그대로의 거친 덩어리예요'], 4: ['포도상', '포도송이처럼 동글동글 뭉쳤어요'], 5: ['큐브', '주사위 모양으로 자랐어요'], 6: ['팔면체', '여덟 면으로 자란 결정이에요'],
    7: ['십이면체', '마름모 열두 면으로 둥글게 자랐어요'], 8: ['육각기둥', '곧게 뻗은 여섯모 기둥이에요'], 9: ['육각판', '납작한 여섯모 판이 포개졌어요'], 10: ['배럴', '가운데가 불룩한 통 모양이에요'],
    11: ['주상 결정', '세로 줄무늬가 새겨진 기둥이에요'], 12: ['블레이드', '칼날처럼 납작하고 길어요'], 13: ['로제트', '꽃잎처럼 겹겹이 피었어요'], 14: ['스프레이', '가는 바늘이 부채처럼 퍼졌어요'],
    15: ['마름모 결정', '비스듬히 기운 상자 모양이에요'], 16: ['노듈', '둥근 덩어리를 깨면 속이 보여요'], 17: ['도그투스', '송곳니처럼 뾰족한 결정이에요'], 18: ['호퍼', '계단처럼 안으로 패며 자랐어요'],
    19: ['쌍정', '두 결정이 서로를 뚫고 자랐어요'], 20: ['북', '얇은 판이 책장처럼 겹쳤어요'], 21: ['클리비지', '결을 따라 반듯하게 쪼개졌어요'], 22: ['섬유상', '비단실 같은 결이 나란해요'], 23: ['드루지', '작은 결정이 별처럼 빼곡해요'],
    24: ['텀블', '굴려서 매끈하게 다듬었어요'], 25: ['팜스톤', '손에 쥐기 좋게 납작하게 다듬었어요'], 26: ['구', '둥근 구슬로 깎았어요'], 27: ['셉터', '가는 기둥 위에 큰 결정이 얹혔어요'], 28: ['캔들', '촛농처럼 작은 결정이 둘러 자랐어요'],
    40: ['팬텀', '속에 예전 결정의 자취가 비쳐요'],
  };
  const cache = {};
  // 다듬은 돌(텀블·팜스톤·구)이 대부분이고, 천연 모양은 가끔 나오는 귀한 돌이다(약 18%).
  // 너무 무르거나 겹겹이 부서져 다듬지 않는 광물은 천연 모양으로만 나온다.
  const NATURAL = 18, RAW_ONLY = GS.RAW_ONLY = new Set(['desert_rose', 'bismuth', 'vanadinite', 'stilbite', 'cavansite', 'japan_twin', 'herkimer']);
  function weights(id) {
    if (cache[id]) return cache[id]; const g = GS.GEM[id], h = g.habit, w = new Map([[h, 10]]), add = (k, v) => { if (!w.has(k)) w.set(k, v); };
    if (g.family === '석영' && [0, 1, 2, 23, 27, 28].includes(h)) { add(0, 5); add(1, 5); add(2, 3); add(23, 3); add(27, 2); add(28, 2); if (g.mat === 0 && g.pat !== 9) add(40, 2.5); }
    if (![13, 14, 18, 20].includes(h)) add(3, 4);
    const sum = [...w.values()].reduce((a, b) => a + b, 0); for (const [k, v] of w) w.set(k, v / sum * NATURAL);
    if (!RAW_ONLY.has(id) && h !== 13 && h !== 18) { w.set(24, 36); w.set(25, 24); w.set(26, 22); }
    return cache[id] = [...w];
  }
  GS.isNatural = f => f < 24 || f > 26;
  const pick = (id, seed) => { const w = weights(id); let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0; h = Math.imul(h ^ h >>> 13, 0xc2b2ae35) >>> 0; h ^= h >>> 16;
    let r = (h >>> 0) / 4294967296 * w.reduce((a, x) => a + x[1], 0); for (const [k, v] of w) if ((r -= v) < 0) return k; return w[w.length - 1][0]; };
  const wrap = k => ({ id: k, natural: GS.isNatural(k), name: GS.FORMS[k][0], desc: GS.FORMS[k][1] });
  GS.formId = pick;
  GS.formOf = (id, seed) => wrap(pick(id, seed));
  GS.formsFor = id => weights(id).map(x => wrap(x[0]));
  GS.seedWithForm = (id, form) => { let s = (Math.random() * 4294967296) >>> 0; for (let i = 0; i < 3000 && pick(id, s) !== +form; i++) s = (s + 0x9e3779b9) >>> 0; return s; };
}
