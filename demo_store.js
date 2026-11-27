/* ===== 체험판 저장소: 서버 함수(RPC)를 브라우저 안에서 흉내 낸다 =====
   원본 사이트는 로그인·채점·코인·점수를 모두 서버 함수(RPC)로 처리한다.
   체험판은 서버 없이 돌아가도록, 같은 이름의 함수를 이 파일의 supaRpc()가 받아서
   이 기기의 localStorage에 기록한다. 다른 기기나 다른 사람과는 기록이 섞이지 않는다.

   흉내 내는 함수
   - lab_submit_chapter : 객관식 채점, 서술형 글자 수 확인, 통과 기록, 코인 지급
   - lab_journal_save   : 서술형 최신 답 저장
   - subway_state_get   : 코인 조회
   - lab_game_state     : 영역별 통과 기록(내 점수 계산에 쓴다)
*/
const DEMO_KEY = 'labdemo_v1';
const DEMO_STUDENT = { name: '체험 학생', classNo: '체험' };
const COIN_OBJ = 10, COIN_ESSAY = 30;   // 원본과 같은 규칙: 처음 맞힌 객관식 1문항 10, 처음 완성한 서술형 1문항 30

function isSupabaseConfigured() { return false; }   // 실제 서버 주소·키는 체험판에 없다

function demoFresh() { return { evalCoins: 0, everPassed: {}, credited: {}, journal: {}, log: [] }; }
function demoLoad() {
  try { const s = JSON.parse(localStorage.getItem(DEMO_KEY) || 'null'); if (s && typeof s === 'object') return Object.assign(demoFresh(), s); } catch (e) {}
  return demoFresh();
}
function demoSave(s) { try { localStorage.setItem(DEMO_KEY, JSON.stringify(s)); } catch (e) {} }

/* 체험 기록 전부 지우기(첫 화면의 단추) */
function demoReset() {
  try {
    Object.keys(localStorage).filter(k => /^labdemo_/.test(k)).forEach(k => localStorage.removeItem(k));
  } catch (e) {}
}

/* 로그인 대신: 어느 화면으로 바로 들어와도 체험 학생으로 시작한다 */
try { if (!sessionStorage.getItem('studentInfo')) sessionStorage.setItem('studentInfo', JSON.stringify(DEMO_STUDENT)); } catch (e) {}

function demoSubmitChapter(p) {
  const S = (typeof ENGINE_STATE !== 'undefined') ? ENGINE_STATE : null;
  if (!S) return { ok: false, error: '문제 화면에서만 제출할 수 있어요.' };
  const st = demoLoad(), chapter = p.p_chapter_id, mode = p.p_mode || 'all';
  const gradable = S.rounds.filter(r => r.kind !== 'opinion'), opinions = S.rounds.filter(r => r.kind === 'opinion');
  const roundResults = gradable.map(r => ({ id: r.id, ok: gradeRound(r) === true }));
  const score = roundResults.filter(x => x.ok).length;
  let passed;
  if (gradable.length) passed = score >= passThresholdFor(gradable);
  else passed = opinions.every(r => String(p.p_answers[r.id] || '').trim().length >= (r.minLen || 20));   // 서술형: 글자 수만 확인
  let coinsGained = 0;
  roundResults.forEach(x => { const k = chapter + '::' + x.id; if (x.ok && !st.credited[k]) { st.credited[k] = true; coinsGained += COIN_OBJ; } });
  opinions.forEach(r => { const k = chapter + '::' + r.id; if (String(p.p_answers[r.id] || '').trim().length >= (r.minLen || 20) && !st.credited[k]) { st.credited[k] = true; coinsGained += COIN_ESSAY; } });
  st.evalCoins += coinsGained;
  if (passed) st.everPassed[chapter + '__' + mode] = true;
  st.log.push({ chapter, mode, score, total: gradable.length, passed, coinsGained, sec: p.p_total_sec, at: Date.now() });
  demoSave(st);
  return { ok: true, score, total: gradable.length, passed, roundResults, coinsGained, coins: st.evalCoins };
}

async function supaRpc(fn, params) {
  params = params || {};
  const st = demoLoad();
  switch (fn) {
    case 'lab_submit_chapter': return demoSubmitChapter(params);
    case 'lab_journal_save': {
      st.journal[params.p_chapter_id + '::' + params.p_round_id] = { title: params.p_round_title, text: params.p_text, at: Date.now() };
      demoSave(st); return { ok: true };
    }
    case 'subway_state_get': return { ok: true, coins: st.evalCoins, evalCoins: st.evalCoins, gameCoins: 0, spent: 0 };
    case 'lab_game_state': return { ok: true, everPassed: st.everPassed };
    default: return { ok: false, error: '체험판에서는 쓰지 않는 기능이에요.' };
  }
}
async function supaSelect() { return []; }
