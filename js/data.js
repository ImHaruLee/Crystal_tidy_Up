// 게임 데이터: 원석, 가게 단계, 업그레이드, 영구 특전
window.GS = window.GS || {};

// 크리스탈 목록은 crystals-a.js(석영·옥수·장석)와 crystals-b.js(그 밖의 광물)에 있다.
// 선반 한 칸 = 가격 등급(tier) 하나. 칸이 완판되면 같은 등급의 다른 크리스탈이 들어온다.
GS.TIER_VALUE = [1, 2, 3, 5, 14, 22, 36, 110, 180, 290, 900, 1500, 2500, 8000, 13000, 22000];
GS.STAGE_TIERS = [4, 7, 10, 13, 16];
GS.GEMS = [...GS.CRYSTALS_A || [], ...GS.CRYSTALS_B || []].sort((a, b) => a.tier - b.tier);
GS.GEMS.forEach(g => { g.value = GS.TIER_VALUE[g.tier]; g.stage = GS.STAGE_TIERS.findIndex(n => g.tier < n); });
GS.GEM = Object.fromEntries(GS.GEMS.map(g => [g.id, g]));
GS.CODEX = GS.GEM;

// cost/fulls = 이 단계로 확장하는 데 필요한 돈과 "가득 채운 선반" 수(현재 단계에서 센 값)
GS.STAGES = [
  { id: 'stall',  name: '창가 원석점',     cost: 0,      fulls: 0,  mult: 1,  unlock: '원석을 쓸어 담아 선반에 올려요', line: '햇살이 비치는 나무 선반과 원석 한 상자.' },
  { id: 'room',   name: '작은 원석방',   cost: 2500,    fulls: 14,  mult: 1.5,  unlock: '두더지 직원과 단골 주문',     line: '단골을 맞을 넓은 방이 생겼어요.' },
  { id: 'store',  name: '원석 상회',     cost: 4e5,  fulls: 32, mult: 2,  unlock: '두드려 깨는 지오드',           line: '간판에 불이 들어왔어요.' },
  { id: 'mall',   name: '원석 백화점',   cost: 6e7,  fulls: 55, mult: 3,  unlock: '원석 비가 내리는 골든타임',     line: '대리석 바닥에 원석이 비쳐요.' },
  { id: 'palace', name: '원석 궁전',     cost: 8e9,  fulls: 80, mult: 4,  unlock: '새 광맥 계약',                line: '세상의 빛이 다 모였어요.' },
];

// 비용 = base * grow^lv. stage = 보이기 시작하는 단계
GS.UPGRADES = [
  { id: 'hand',   name: '큰 손',         stage: 0, base: 20,   grow: 2.6, max: 14, icon: 'hand',   desc: '한 번에 더 많이 쥐어요' },
  { id: 'cargo',  name: '대량 매입',     stage: 0, base: 30,   grow: 2.45, max: 16, icon: 'crate',  desc: '한 번에 들어오는 원석이 늘어요' },
  { id: 'polish', name: '세공 솜씨',     stage: 0, base: 40,   grow: 1.7, max: 80, icon: 'polish', desc: '모든 원석값이 올라요' },
  { id: 'reach',  name: '자석 장갑',     stage: 0, base: 45,   grow: 2.9, max: 12, icon: 'magnet', desc: '더 멀리 있는 원석까지 끌려와요' },
  { id: 'truck',  name: '빠른 배송',     stage: 0, base: 70,   grow: 2.9,  max: 14, icon: 'truck',  desc: '다음 상자가 더 빨리 와요' },
  { id: 'shelf',  name: '넓은 선반',     stage: 0, base: 90,   grow: 3.3,  max: 8, icon: 'shelf',  desc: '많이 담길수록 완판 보너스가 커져요' },
  { id: 'shiny',  name: '반짝이는 눈',   stage: 1, base: 2500,  grow: 3.0,  max: 12, icon: 'eye',    desc: '10배 비싼 빛나는 원석이 자주 나와요' },
  { id: 'mole',   name: '두더지 직원',   stage: 1, base: 2500,  grow: 5.5,  max: 8,  icon: 'mole',   desc: '혼자서도 척척 정리해요' },
  { id: 'boots',  name: '두더지 장화',   stage: 1, base: 5000, grow: 3.0,  max: 12, icon: 'boots',  desc: '두더지가 더 빠르고 많이 날라요' },
  { id: 'regular',name: '단골 장부',     stage: 1, base: 6000, grow: 3.1,  max: 12, icon: 'book',   desc: '단골 주문의 보수가 커져요' },
  { id: 'geode',  name: '지오드 산지',   stage: 2, base: 200000,  grow: 3.3,  max: 12, icon: 'geode',  desc: '지오드가 자주, 더 크게 들어와요' },
  { id: 'taste',  name: '감정 안목',     stage: 2, base: 300000,  grow: 3.4,  max: 10, icon: 'loupe',  desc: '비싼 원석이 더 많이 섞여요' },
  { id: 'gold',   name: '긴 골든타임',   stage: 3, base: 2e7,  grow: 3.4,  max: 10, icon: 'sun',    desc: '골든타임이 길고 강해져요' },
];
GS.UP = Object.fromEntries(GS.UPGRADES.map(u => [u.id, u]));

// 별빛 조각으로 사는 영구 특전. 비용 = base + lv*step
GS.PERKS = [
  { id: 'p_value', name: '이름난 가게',   base: 1, step: 1, max: 50, desc: '모든 수입 +50%' },
  { id: 'p_hand',  name: '타고난 손',     base: 2, step: 2, max: 5,  desc: '처음부터 6개씩 더 쥐어요' },
  { id: 'p_cargo', name: '광산 직거래',   base: 2, step: 3, max: 5,  desc: '들어오는 원석 +25%' },
  { id: 'p_mole',  name: '의리의 두더지', base: 3, step: 4, max: 3,  desc: '두더지 한 마리와 함께 시작해요' },
  { id: 'p_shiny', name: '별을 품은 돌',  base: 3, step: 3, max: 5,  desc: '빛나는 원석 확률 +2%p' },
  { id: 'p_stage', name: '빠른 이사',     base: 5, step: 6, max: 3,  desc: '한 단계 큰 가게에서 시작해요' },
];

GS.MORE_ACHIEVEMENTS = [
  { id: 'clear1',   name: '말끔한 작업대',   desc: '작업대를 처음으로 싹 비우기',          test: { kind: 'clears', n: 1 } },
  { id: 'streak5',  name: '흐트러짐 없이',   desc: '다섯 상자를 연달아 말끔히 비우기',      test: { kind: 'streak', n: 5 } },
  { id: 'species8', name: '돌에 눈뜬 사람',  desc: '크리스탈 8종 정리하기',                test: { kind: 'species', n: 8 } },
  { id: 'clear50',  name: '정리의 고수',     desc: '작업대를 50번 말끔히 비우기',          test: { kind: 'clears', n: 50 } },
  { id: 'species24',name: '크리스탈 수집가', desc: '크리스탈 24종 정리하기',               test: { kind: 'species', n: 24 } },
  { id: 'streak30', name: '고요한 손길',     desc: '서른 상자를 연달아 말끔히 비우기',      test: { kind: 'streak', n: 30 } },
  { id: 'species48',name: '걸어다니는 도감', desc: '크리스탈 48종 정리하기',               test: { kind: 'species', n: 48 } },
  { id: 'species64',name: '크리스탈 사전',   desc: '크리스탈 64종을 모두 정리하기',         test: { kind: 'species', n: 64 } },
];
