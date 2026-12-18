// 내 기록 (기록 보관소)
(function () {
  const A = window.ARENA, { api, esc } = SP;
  const POS = { agree: '찬성', disagree: '반대', conditional: '조건부' };
  const pad = (n) => String(n).padStart(2, '0');
  const row = (k, v) => `<div class="srow"><span>${k}</span><span>${v}</span></div>`;

  A.register('records', {
    top: () => ({ k: '기록', big: 'RECAP' }),
    async mount(view) {
      const ui = A.frame(view, { kicker: '기록 보관소', title: '내 경기 기록', foot: false });
      const r = await api('/api/s/records');
      const lessons = (r.lessons || []).slice().sort((a, b) => a.lessonNo - b.lessonNo);
      if (!lessons.length) {
        ui.body.innerHTML = '<div class="msg-sys" style="display:block;width:fit-content;margin:40px auto">아직 기록이 없어요. 경기를 하고 나면 여기에 쌓여요.</div>';
        A.setExtra('');
        return;
      }
      let cur = lessons[lessons.length - 1].lessonNo;

      // 왼쪽 코너 아래: 차시 목록
      const list = document.createElement('div');
      list.className = 'pin';
      function renderList() {
        const have = new Map(lessons.map((l) => [l.lessonNo, l]));
        list.innerHTML = '<div class="k">차시 고르기</div><div class="toc" style="margin-top:6px">' +
          Array.from({ length: 8 }, (_, i) => i + 1).map((n) => have.has(n)
            ? `<button data-n="${n}" class="${n === cur ? 'on' : 'done'}"><span class="m">${n === cur ? '▶' : '·'}</span>${n}차시</button>`
            : `<button class="locked" disabled><span class="m"> </span>${n}차시 · 기록 없음</button>`).join('') + '</div><p>8차시가 끝나면 모두 지워져요.</p>';
        list.querySelectorAll('button[data-n]').forEach((b) => (b.onclick = () => { cur = Number(b.dataset.n); renderList(); renderLesson(); }));
      }
      A.setExtra(list);

      function renderLesson() {
        const l = lessons.find((x) => x.lessonNo === cur);
        view.querySelector('h1').textContent = `${l.lessonNo}차시 경기 기록 · ${l.topic}`;
        const main = [], side = [];
        if (l.sparring.length) {
          const first = l.sparring[0], last = l.sparring[l.sparring.length - 1];
          const marks = l.sparring.flatMap((x) => x.marks || []);
          const lv = SP.pressure(l.sparring);
          main.push(`<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:4px"><span style="font-weight:900;font-size:19px">생각 스파링</span>${lv ? `<span class="badge">AI가 땀을 흘렸다 · 흔들림 ${lv}칸</span>` : ''}</div>`);
          main.push(row('논제', esc(l.question)));
          main.push(row('처음 입장', `${POS[first.position]} · ${esc(first.stance)}`));
          main.push(row('반론 응답', `받아들임 ${marks.filter((m) => m.choice === 'accept').length} · 반박 ${marks.filter((m) => m.choice === 'rebut').length}`));
          l.sparring.forEach((x) => main.push(row(`${x.round}라운드`, (x.ai.counters || []).map((c) => {
            const m = (x.marks || []).find((y) => y.id === c.id);
            return `· ${esc(c.text)}${m ? `<br>&nbsp;&nbsp;→ <b>${m.choice === 'accept' ? '받아들임' : '반박'}</b>: ${esc(m.reason)}` : ''}`;
          }).join('<br>') || '<span class="sub">반론 없음</span>')));
          for (const x of l.sparring) {
            if (x.ai.rebuttal_check) main.push(row(`${x.round - 1}라운드 응답 평가`, esc(x.ai.rebuttal_check).replaceAll('\n', '<br>')));
            if (x.ai.finalReview) main.push(row(`${x.round}라운드 종료 평가`, esc(x.ai.finalReview.text).replaceAll('\n', '<br>')));
          }
          main.push(row('최종 입장', `<b>${POS[last.position]} · ${esc(last.stance)}</b><br><span class="sub">근거: ${last.reasons.map(esc).join(' / ')}</span>`));
        } else main.push('<p class="hint">이 차시에는 생각 스파링 기록이 없어요.</p>');
        const c = l.agree?.counts || {};
        if (l.agree?.note || Object.keys(c).length) side.push(`<div class="note-card"><b style="font-family:var(--sans);font-size:16px">동의 실험</b><div class="mono" style="font-size:14px;color:#c9c6be">유지 ${c.keep || 0} · 일부 수정 ${c.partial || 0} · 완전히 바꿈 ${c.flip || 0}</div>${l.agree.note ? `<div style="font-size:14px;color:var(--dim)">내 소감: ${esc(l.agree.note)}</div>` : ''}</div>`);
        if (l.detective) side.push(`<div class="note-card"><b style="font-family:var(--sans);font-size:16px">오류 탐정</b><div class="mono" style="font-size:14px;color:#c9c6be">${l.detective.answers.map((a) => `${pad(a.n)}번 · ${esc(a.type)}`).join('<br>')}</div></div>`);
        side.push('<div class="hint" style="border-left:2px solid var(--line-3);padding-left:12px;line-height:1.6">이 기록을 보면서<br>손으로 논증문을 써 보세요.</div>');
        ui.body.innerHTML = `<div class="rec-grid" style="display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:22px"><div>${main.join('')}</div><div style="display:flex;flex-direction:column;gap:12px">${side.join('')}</div></div>`;
        if (window.matchMedia('(max-width: 1100px)').matches) ui.body.querySelector('.rec-grid').style.gridTemplateColumns = '1fr';
      }
      renderList();
      renderLesson();
    },
  });
})();
