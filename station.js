// 연구소 첫 화면(체험판): 입장 · 연구 노트(단원 선택) · 내 점수
// 원본은 로그인 뒤 서버에서 코인·통과 기록을 받아 오지만, 체험판은 demo_store.js의 supaRpc가 대신 돌려준다.
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let ST = null, PASSED = {};

// 수행평가 연구 노트 6영역: 기본 8 + 영역 1~5 객관식·서술형 각 1점 + 영역 6 보고서 2점 = 20점
// demo: false인 영역은 체험판에서 열지 않는다(구성만 보여 준다)
const CHAPTERS = [
  { num: 16, t: '태양 에너지와 에너지 전환', obj: 1, essay: 1, demo: true, ex: '실제 사례: 시화호 조력 발전소' },
  { num: 15, t: '지구 열수지, 온실 효과와 지구 온난화', obj: 1, essay: 1, demo: false },
  { num: 23, t: '사막화와 엘니뇨', obj: 1, essay: 1, demo: true, ex: '실제 사례: 엘니뇨와 페루 안초비 조업 취소' },
  { num: 17, t: '발전의 원리와 신재생 에너지', obj: 1, essay: 1, demo: false },
  { num: 20, t: '열 출입', obj: 1, essay: 1, demo: true, ex: '실제 사례: 일회용 손난로 저온 화상' },
  { num: 24, t: '통합과학 총정리 (Q-사이클 보고서)', obj: 0, essay: 2, demo: true, ex: '질문 → 확장 → 탐구 → 표현 → 성찰' },
];
const TERM_BASE = 8;
const key = (c, mode) => `ch${c.num}_seed_v1__${mode}`;
function termScore() {
  let got = 0, total = 0, demoMax = 0;
  for (const c of CHAPTERS) {
    total += c.obj + c.essay; if (c.demo) demoMax += c.obj + c.essay;
    if (c.obj && PASSED[key(c, 'obj')]) got += c.obj;
    if (PASSED[key(c, 'essay')]) got += c.essay;
  }
  return { got, total, demoMax, score: TERM_BASE + got };
}

async function load() {
  const [st, gs] = await Promise.all([supaRpc('subway_state_get'), supaRpc('lab_game_state')]);
  ST = st?.ok ? st : ST; PASSED = gs?.everPassed || PASSED;
  render();
}
function render() {
  $('who').textContent = '👤 체험 학생';
  $('coinPill').textContent = '🪙 ' + (ST ? ST.coins : '-');
}

/* ---------- 시트 ---------- */
function sheet(html) { $('sheetCard').innerHTML = html + '<div class="row" style="margin-top:14px"><button class="btn ghost" data-close>닫기</button></div>'; $('sheet').classList.add('on'); $('sheetCard').querySelectorAll('[data-close]').forEach(b => b.onclick = closeSheet); }
function closeSheet() { $('sheet').classList.remove('on'); render(); }
$('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });

function notes() {
  const sc = termScore();
  const row = c => {
    const file = `unit${c.num}.html`;
    const btn = (mode, label) => { const ok = !!PASSED[key(c, mode)];
      return `<button class="btn ${ok ? 'ghost' : ''}" ${c.demo ? '' : 'disabled'} data-go="${file}?mode=${mode}">${label} ${ok ? '✓' : ''}</button>`; };
    return `<div class="it"><div><div class="nm">영역 ${CHAPTERS.indexOf(c) + 1}. ${esc(c.t)}${c.ex ? `<small>${esc(c.ex)}</small>` : ''}</div></div>
      <div class="row">${c.demo ? '' : '<span class="tag lock">체험판에서는 잠김</span>'}${c.obj ? btn('obj', '객관식(1점)') : ''}${btn('essay', c.essay === 2 ? '보고서(2점)' : '서술형(1점)')}</div></div>`;
  };
  sheet(`<h2>📓 연구 노트</h2><p>영역 1~5는 객관식과 서술형이 1점씩, 영역 6은 Q-사이클 보고서(질문→확장→탐구→표현→성찰)가 2점이다. 객관식은 통과 기준 이상 맞히면 1점, 서술형은 모든 문항을 정해진 글자 수 이상 쓰면 1점이다. 처음 맞힌 객관식 1문항마다 🪙10, 처음 완성한 서술형 1문항마다 🪙30을 받는다.</p>
    <p>🪙 모은 코인은 <b>막차</b> 첫 화면의 「🎰 유물 뽑기」에서 쓴다.</p>
    <p>지금 수행평가: <b style="color:var(--acc)">${sc.score}점</b> / 20점 (기본 ${TERM_BASE} + 받은 점수 ${sc.got}/${sc.total})</p>
    <p style="font-size:12.5px">체험판에서는 영역 1·3·5·6이 열려 있고, 객관식은 4문항 중 3문항 이상 맞히면 통과다. 서술형 글자 수 기준도 실제보다 낮췄다.</p>
    <div class="list">${CHAPTERS.map(row).join('')}</div>`);
  $('sheetCard').querySelectorAll('[data-go]').forEach(b => b.onclick = () => { try { sessionStorage.setItem('lastDeptId', 'notes'); } catch {} location.href = b.dataset.go; });
}

function record() {
  const sc = termScore(), st = demoLoad();
  const row = (l, v) => `<div class="it"><span class="nm">${l}</span><span class="ds">${v}</span></div>`;
  const detail = `<p>기본점수 ${TERM_BASE}점 + 연구 노트 ${sc.got}점</p>
    <div class="list">${CHAPTERS.map((c, k) => row('영역 ' + (k + 1) + '. ' + esc(c.t),
      c.demo ? (c.obj ? `객관식 ${PASSED[key(c, 'obj')] ? '✓ 1점' : '—'} · ` : '') + `${c.essay === 2 ? '보고서' : '서술형'} ${PASSED[key(c, 'essay')] ? '✓ ' + c.essay + '점' : '—'}` : '체험판에서는 잠김')).join('')}</div>`;
  const tries = st.log.length;
  sheet(`<h2>📋 내 점수</h2><div class="list">
    <div class="it" style="display:block;padding:12px 14px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px">
      <b style="font-size:16px">수행평가 (지금까지)</b><span class="score" style="font-size:30px">${sc.score}<small style="font-size:14px;color:var(--sub)"> / 20점</small></span></div>
      <details open style="margin-top:6px"><summary style="cursor:pointer;font-weight:700">세부 점수</summary><div style="margin-top:8px">${detail}</div></details></div>
    <div class="it" style="display:block;padding:12px 14px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px">
      <b style="font-size:16px">🪙 코인</b><span class="score" style="font-size:30px">${st.evalCoins}</span></div>
      <p style="margin:6px 0 0">제출 ${tries}번 · 객관식은 처음 맞힌 문항마다 🪙10, 서술형은 처음 완성한 문항마다 🪙30. 같은 문항으로는 코인을 다시 받지 않는다.</p></div>
    </div>
    <p style="font-size:12px;color:var(--sub)">실제 수업에서는 선생님이 서술형을 읽고 최종 점수를 확정한다. 체험판 점수는 이 기기에만 저장된다.</p>`);
}

const OPEN = { notes, record };
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => OPEN[b.dataset.open]());

/* ---------- 입장(로그인 대신) ---------- */
async function enter() {
  try { sessionStorage.setItem('labdemo_entered', '1'); } catch {}
  $('loginScreen').classList.add('hide'); $('labApp').classList.remove('hide');
  render(); await load();
  let last = null; try { last = sessionStorage.getItem('lastDeptId'); sessionStorage.removeItem('lastDeptId'); } catch {}
  if (last) notes();   // 문제 화면에서 돌아왔으면 연구 노트를 다시 연다
}
$('enterBtn').onclick = enter;
$('logoutBtn').onclick = () => { try { sessionStorage.removeItem('labdemo_entered'); } catch {} location.reload(); };
$('resetBtn').onclick = () => { if (confirm('이 기기에 저장된 체험 기록(코인·점수·답안)을 모두 지울까요?')) { demoReset(); location.reload(); } };
window.addEventListener('focus', () => { if (!$('labApp').classList.contains('hide')) load(); });
let entered = null; try { entered = sessionStorage.getItem('labdemo_entered'); } catch {}
if (entered) enter();
