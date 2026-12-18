// 오류 탐정: 문장을 누르면 그 자리에서 노트가 펼쳐진다
(function () {
  const A = window.ARENA, { api, esc, toast } = SP;
  const pad = (n) => String(n).padStart(2, '0');

  A.register('detective', {
    top: () => ({ k: '오류 탐정', big: '찾는 중', sub: '찾기 → 채점' }),
    async mount(view) {
      const S = { data: null, picks: new Map(), alive: true, timer: 0, fresh: false };
      this.S = S;
      const ui = A.frame(view, { kicker: '오류 탐정 · AI가 쓴 글', title: '수상한 문장을 눌러 반칙 이름과 이유를 적어요' });
      A.onTick = null;

      function renderWork() {
        const d = S.data;
        ui.body.innerHTML = `<div id="dt-sents" style="display:flex;flex-direction:column;gap:6px"></div>
          <div class="hint" style="margin-top:16px;border-top:1px dashed var(--line-2);padding-top:12px">반칙 후보 · ${d.errorNames.map(esc).join(' · ')}</div>`;
        const box = ui.body.querySelector('#dt-sents');
        box.innerHTML = d.passage.map((s) => {
          const p = S.picks.get(s.n);
          return `<div class="sent ${p ? 'picked' : ''}" data-n="${s.n}">
            <button class="sentence" data-n="${s.n}" aria-pressed="${!!p}"><span class="num">${p ? '◉' : pad(s.n)}</span><span>${esc(s.text)}</span>${p ? '<span class="mark">✕ 빼기</span>' : ''}</button>
            ${p ? `<div class="inline-note">
              <select class="field" data-type="${s.n}" aria-label="${s.n}번 문장의 반칙 이름"><option value="">반칙 이름 고르기</option>${d.errorNames.map((n) => `<option ${p.type === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
              <textarea class="field" data-why="${s.n}" maxlength="300" rows="2" aria-label="${s.n}번 문장이 왜 반칙인지" placeholder="왜 반칙일까? 어디가, 왜 잘못인지 써 보세요.">${esc(p.why)}</textarea>
            </div>` : ''}</div>`;
        }).join('');
        box.querySelectorAll('button.sentence').forEach((b) => (b.onclick = () => toggle(Number(b.dataset.n))));
        box.querySelectorAll('[data-type]').forEach((el) => (el.onchange = () => { S.picks.get(Number(el.dataset.type)).type = el.value; check(); }));
        box.querySelectorAll('[data-why]').forEach((el) => {
          SP.noPaste(el); SP.counter(el, 30, 300);
          el.oninput = () => { S.picks.get(Number(el.dataset.why)).why = el.value; check(); };
        });
        ui.foot.innerHTML = `<span class="hint grow" id="dt-count"></span><button class="btn primary" id="dt-submit">제출하고 정답 보기 ▶</button>`;
        ui.foot.querySelector('#dt-submit').onclick = submit;
        check();
      }
      function toggle(n) {
        if (S.picks.has(n)) S.picks.delete(n); else S.picks.set(n, { type: '', why: '' });
        renderWork();
        const t = ui.body.querySelector(`[data-type="${n}"]`);
        if (t) t.focus();
      }
      function check() {
        const ok = S.picks.size > 0 && [...S.picks.values()].every((p) => p.type && p.why.trim().length >= 30);
        const b = ui.foot.querySelector('#dt-submit');
        if (b) b.disabled = !ok;
        const c = ui.foot.querySelector('#dt-count');
        if (c) c.textContent = S.picks.size ? `고른 문장 ${S.picks.size}개 · 이유는 30자 이상 · 제출하면 고칠 수 없어요` : '수상한 문장을 눌러 고르세요.';
      }
      async function submit() {
        if (!confirm('제출하면 고칠 수 없어요. 제출할까요?')) return;
        const btn = ui.foot.querySelector('#dt-submit');
        btn.disabled = true; btn.textContent = 'AI가 채점하는 중…';
        try {
          const answers = [...S.picks.entries()].map(([n, p]) => ({ n, type: p.type, why: p.why.trim() }));
          const r = await api('/api/s/detective/submit', { method: 'POST', body: { passageId: S.data.passageId, answers } });
          A.bumpUsed();
          S.data.result = r.result;
          await A.band('채점', 'CHECK', 'RESULT');
          A.punch();
          S.fresh = true;
          await renderResult();
          A.refresh().catch(() => {});
        } catch (e) {
          toast(e.message, 6000);
          btn.disabled = false; btn.textContent = '제출하고 정답 보기 ▶';
        }
      }
      async function renderResult() {
        const d = S.data, r = d.result;
        A.setTop({ k: '오류 탐정', big: '채점 끝', sub: '찾기 → 채점' }, true);
        view.querySelector('h1').textContent = '수사 결과';
        const status = {};
        r.key.forEach((k) => (status[k.n] = 'missed'));
        r.marks.forEach((m) => (status[m.n] = m.status === 'correct' ? 'correct' : m.status === 'sentence_only' ? 'missed' : 'wrong'));
        const label = { correct: '✓ 맞힘', missed: '놓침', wrong: '반칙 아님' };
        const keys = r.key.map((k) => {
          const mine = r.marks.find((m) => m.n === k.n);
          const verdict = !mine ? '놓침' : mine.status === 'correct' ? '맞힘' : `내 답: ${esc(mine.type)}`;
          return `<div class="note-card"><div class="top"><b>${pad(k.n)} · ${esc(k.type)}</b><span class="hint">${verdict}</span></div>
            ${k.claim ? `<div class="hint">AI가 지어낸 근거: ${esc(k.claim)}</div>` : ''}<div style="font-size:15px">${esc(k.why)}</div></div>`;
        }).join('') + r.marks.filter((m) => m.status === 'wrong').map((m) =>
          `<div class="note-card"><div class="top"><b>${pad(m.n)}</b><span class="hint">내가 고른 ${esc(m.type)} · 정답 목록에 없음</span></div><div style="font-size:15px">내 이유: ${esc(m.why)}</div></div>`).join('');
        const fb = r.feedback || '피드백을 불러오지 못했어요. 정답과 설명을 확인해 보세요.';
        ui.body.innerHTML = `
          <div class="legend" style="margin-bottom:10px"><span>▣ 실선 = 맞힘</span><span>┄ 점선 = 놓침·이름이 다름</span><span><s>취소선</s> = 반칙이 아닌 문장</span></div>
          <div style="display:flex;flex-direction:column;gap:6px">${d.passage.map((s) => `<div class="sentence ${status[s.n] || ''}" style="cursor:default"><span class="num">${pad(s.n)}</span><span>${esc(s.text)}</span>${status[s.n] ? `<span class="mark">${label[status[s.n]]}</span>` : ''}</div>`).join('')}</div>
          <h2 style="font-size:18px;margin:20px 0 0">AI의 피드백</h2>
          <div class="msg-ai" style="max-width:100%;margin-top:10px"><span class="av">AI</span><div class="col"><div class="b"><span id="dt-fb">${S.fresh ? '' : esc(fb)}</span></div></div></div>
          <p class="hint" style="margin:8px 0 0">AI의 피드백도 틀릴 수 있어요. 납득이 안 되면 선생님께 물어보세요.</p>
          <h2 style="font-size:18px;margin:20px 0 0">정답과 설명</h2>
          <div class="keys">${keys}</div>`;
        ui.foot.innerHTML = '<span class="grow"></span><button class="btn" id="dt-hub">종목 고르기로</button>';
        ui.foot.querySelector('#dt-hub').onclick = () => A.go('hub');
        if (S.fresh) {
          S.fresh = false;
          await A.typeAll([{ el: ui.body.querySelector('#dt-fb'), text: fb }]);
        }
      }
      async function load() {
        try {
          S.data = await api('/api/s/detective');
          if (!S.alive) return;
          if (!S.data.ready) {
            ui.body.innerHTML = `<div class="msg-sys" style="display:block;width:fit-content;margin:40px auto"><span class="typing"><i></i><i></i><i></i></span> ${esc(S.data.message)}</div>`;
            ui.foot.innerHTML = '<span class="hint grow">선생님이 글을 열면 바로 시작돼요.</span>';
            clearTimeout(S.timer);
            S.timer = setTimeout(load, 15000);
            return;
          }
          if (S.data.submitted) renderResult(); else renderWork();
        } catch (e) { toast(e.message, 6000); }
      }
      await load();
    },
    unmount() { if (this.S) { this.S.alive = false; clearTimeout(this.S.timer); } },
  });
})();
