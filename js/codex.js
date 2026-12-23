// 업적과 단골 손님
window.GS = window.GS || {};

// 업적: 쉬운 것부터 어려운 순서. desc는 조건을 그대로 적어요.
GS.ACHIEVEMENTS = [
  { id: 'ach_sort10',    name: '첫 정리',          desc: '원석을 총 10알 정리해요.',                 test: { kind: 'sortedAll', n: 10 } },
  { id: 'ach_hand5',     name: '한 줌의 시작',     desc: '한 번에 원석을 5알 이상 쥐어요.',           test: { kind: 'hand', n: 5 } },
  { id: 'ach_full1',     name: '첫 완판',          desc: '선반 한 칸을 가득 채워요.',                 test: { kind: 'fulls', n: 1 } },
  { id: 'ach_orders1',   name: '첫 단골',          desc: '단골 주문을 1번 채워요.',                   test: { kind: 'orders', n: 1 } },
  { id: 'ach_earn1k',    name: '짤랑짤랑',         desc: '누적 수입이 1,000을 넘어요.',               test: { kind: 'earned', n: 1000 } },
  { id: 'ach_sort100',   name: '손에 익은 솜씨',   desc: '원석을 총 100알 정리해요.',                 test: { kind: 'sortedAll', n: 100 } },
  { id: 'ach_full10',    name: '열 칸의 행복',     desc: '가득 채운 선반이 10칸이 돼요.',             test: { kind: 'fulls', n: 10 } },
  { id: 'ach_geode1',    name: '쿵! 첫 지오드',    desc: '지오드를 1번 깨요.',                        test: { kind: 'geodes', n: 1 } },
  { id: 'ach_shiny1',    name: '반짝 발견',        desc: '빛나는 원석을 1알 찾아요.',                 test: { kind: 'shinies', n: 1 } },
  { id: 'ach_stage1',    name: '지붕이 생겼어요',  desc: '가게를 작은 원석방으로 키워요.',            test: { kind: 'stage', n: 1 } },
  { id: 'ach_hand25',    name: '두 손 가득',       desc: '한 번에 원석을 25알 이상 쥐어요.',          test: { kind: 'hand', n: 25 } },
  { id: 'ach_sort1000',  name: '선반이 바빠요',    desc: '원석을 총 1,000알 정리해요.',               test: { kind: 'sortedAll', n: 1000 } },
  { id: 'ach_orders20',  name: '단골 장부 한 권',  desc: '단골 주문을 20번 채워요.',                  test: { kind: 'orders', n: 20 } },
  { id: 'ach_gold1',     name: '골든타임 첫인사',  desc: '골든타임을 1번 맞아요.',                    test: { kind: 'golds', n: 1 } },
  { id: 'ach_earn1m',    name: '목돈 마련',        desc: '누적 수입이 100만을 넘어요.',               test: { kind: 'earned', n: 1e6 } },
  { id: 'ach_stage2',    name: '간판에 불이 들어왔어요', desc: '가게를 원석 상회로 키워요.',          test: { kind: 'stage', n: 2 } },
  { id: 'ach_full50',    name: '선반 장인',        desc: '가득 채운 선반이 50칸이 돼요.',             test: { kind: 'fulls', n: 50 } },
  { id: 'ach_runs1',     name: '새 출발',          desc: '가게를 처음부터 다시 열어요.',              test: { kind: 'runs', n: 1 } },
  { id: 'ach_sort1e4',   name: '원석 도매상',      desc: '원석을 총 1만 알 정리해요.',                test: { kind: 'sortedAll', n: 1e4 } },
  { id: 'ach_geode100',  name: '지오드 사냥꾼',    desc: '지오드를 100번 깨요.',                      test: { kind: 'geodes', n: 100 } },
  { id: 'ach_shiny100',  name: '은하수 상인',      desc: '빛나는 원석을 100알 찾아요.',               test: { kind: 'shinies', n: 100 } },
  { id: 'ach_hand50',    name: '손이 곧 상자',     desc: '한 번에 원석을 50알 이상 쥐어요.',          test: { kind: 'hand', n: 50 } },
  { id: 'ach_stage3',    name: '대리석 바닥',      desc: '가게를 원석 백화점으로 키워요.',            test: { kind: 'stage', n: 3 } },
  { id: 'ach_orders100', name: '줄 서는 단골',     desc: '단골 주문을 100번 채워요.',                 test: { kind: 'orders', n: 100 } },
  { id: 'ach_gold20',    name: '황금빛 장사꾼',    desc: '골든타임을 20번 맞아요.',                   test: { kind: 'golds', n: 20 } },
  { id: 'ach_full200',   name: '벽면이 원석으로',  desc: '가득 채운 선반이 200칸이 돼요.',            test: { kind: 'fulls', n: 200 } },
  { id: 'ach_earn1b',    name: '억 단위 가게',     desc: '누적 수입이 10억을 넘어요.',                test: { kind: 'earned', n: 1e9 } },
  { id: 'ach_stage4',    name: '세상의 빛이 모여요', desc: '가게를 원석 궁전으로 키워요.',            test: { kind: 'stage', n: 4 } },
  { id: 'ach_sort1e5',   name: '원석 창고지기',    desc: '원석을 총 10만 알 정리해요.',               test: { kind: 'sortedAll', n: 1e5 } },
  { id: 'ach_full1000',  name: '천 칸의 가게',     desc: '가득 채운 선반이 1,000칸이 돼요.',          test: { kind: 'fulls', n: 1000 } },
  { id: 'ach_runs5',     name: '다섯 번의 개업',   desc: '가게를 5번 새로 열어요.',                   test: { kind: 'runs', n: 5 } },
  { id: 'ach_earn1t',    name: '조 단위 상회',     desc: '누적 수입이 1조를 넘어요.',                 test: { kind: 'earned', n: 1e12 } },
];

// 단골: ask 줄의 {gem}은 원석 이름으로, {n}은 개수로 바뀌어요. {gem} 뒤에는 조사를 붙이지 않아요.
GS.CUSTOMERS = [
  {
    name: '목걸이 만드는 연이', kind: 0,
    ask: ['{gem} {n}알만 골라 주실래요?', '목걸이에 쓸 {gem} {n}알 있을까요?', '실에 꿸 {gem} {n}알이 필요해요.'],
    thanks: ['반짝이는 게 딱 좋아요!', '이 돌로 예쁜 목걸이 만들게요.'],
  },
  {
    name: '반지 맞추는 도윤', kind: 1,
    ask: ['반지 세공에 {gem} {n}알 필요해요.', '{gem} {n}알, 깨끗한 걸로 주세요.', '오늘은 {gem} {n}알만 챙겨 갈게요.'],
    thanks: ['손에 딱 맞는 돌이에요, 고마워요.', '다음 주에 또 들를게요.'],
  },
  {
    name: '인테리어 하는 해솔', kind: 2,
    ask: ['창가에 둘 {gem} {n}알 찾고 있어요.', '{gem} {n}알이면 장식장이 살아나요.', '햇빛 받으면 예쁠 {gem} {n}알 주세요.'],
    thanks: ['공간이 한층 환해질 것 같아요.', '선반이 정말 근사해졌어요.'],
  },
  {
    name: '유치원 교사 나래', kind: 3,
    ask: ['수업 자료로 {gem} {n}알 필요해요.', '아이들에게 보여줄 {gem} {n}알 주세요.', '만져 봐도 되는 {gem} {n}알 있을까요?'],
    thanks: ['아이들이 좋아할 거예요!', '내일 수업이 기대돼요.'],
  },
  {
    name: '별자리 공부하는 한결', kind: 4,
    ask: ['노트에 적을 {gem} {n}알 부탁해요.', '{gem} {n}알로 작은 전시를 열 거예요.', '결정 모양이 다른 {gem} {n}알 주세요.'],
    thanks: ['별자리 노트에 적어 둘게요.', '좋은 돌을 고르는 눈이 있으시네요.'],
  },
  {
    name: '조각가 바다', kind: 5,
    ask: ['작품에 쓸 {gem} {n}알 부탁드려요.', '{gem} {n}알이면 조각이 살아나요.', '결이 고운 {gem} {n}알 있나요?'],
    thanks: ['결을 따라 천천히 깎아 볼게요.', '작품이 완성되면 보러 오세요.'],
  },
  {
    name: '합창단 소리', kind: 0,
    ask: ['무대 드레스 장식에 {gem} {n}알!', '{gem} {n}알 모으면 장식이 완성돼요.', '반짝이는 {gem} {n}알 부탁해요.'],
    thanks: ['무대에서 반짝반짝 빛날게요.', '공연 소식도 꼭 전해 드릴게요.'],
  },
  {
    name: '도자기 굽는 하늘', kind: 1,
    ask: ['유약 위에 올릴 {gem} {n}알 주세요.', '{gem} {n}알이면 접시 하나가 완성돼요.', '가마에 넣기 전에 {gem} {n}알 필요해요.'],
    thanks: ['유약 색이 어떻게 나올지 기대돼요.', '가마에서 꺼내면 소식 전할게요.'],
  },
  {
    name: '카페 사장 다온', kind: 2,
    ask: ['카운터에 둘 {gem} {n}알 필요해요.', '진열용 {gem} {n}알 골라 주세요.', '{gem} {n}알만 있으면 진열이 끝나요.'],
    thanks: ['카운터가 훨씬 예뻐졌어요.', '단골 손님들도 좋아할 거예요.'],
  },
  {
    name: '손뜨개 하는 봄', kind: 3,
    ask: ['뜨개 가방에 달 {gem} {n}알 주세요.', '{gem} {n}알로 단추를 만들 생각이에요.', '색이 고운 {gem} {n}알 있을까요?'],
    thanks: ['단추 달면 사진 보내 드릴게요.', '천천히 엮어서 완성할게요.'],
  },
];

GS.ACHIEVEMENTS.push(...GS.MORE_ACHIEVEMENTS || []);
