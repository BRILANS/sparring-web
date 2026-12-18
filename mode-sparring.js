// 생각 스파링 (채팅)
(function () {
  const A = window.ARENA, { api, esc, toast } = SP;
  const POS = { agree: '찬성', disagree: '반대', conditional: '조건부' };

  A.register('sparring', {
    top: () => roundTop(),
    async mount(view) {
      const S = {
        st: { rounds: [], maxRounds: 3, question: '' },
        form: { position: '', stance: '', reasons: ['', ''] },
        marks: {}, mode: 'write', alert: null, waiting: false, fresh: false, alive: true,
      };
      this.S = S;
      const ui = A.frame(view, { kicker: '생각 스파링 · 오늘의 논제', title: '' });
      ui.body.classList.add('ring-scroll');
      ui.body.innerHTML = '<div class="chat" id="sp-chat" aria-live="polite"></div>';
      const composer = document.createElement('div');
      composer.className = 'composer hidden';
      ui.body.append(composer);
      const chat = ui.body.querySelector('#sp-chat');
      const scrollEnd = () => {
        const target = S.mode === 'summary' ? chat.querySelector('.sumcard') :
          !composer.classList.contains('hidden') ? composer : null;
        if (!target) { ui.body.scrollTop = ui.body.scrollHeight; return; }
        if (target === composer && (!S.st.rounds.length || S.alert)) { ui.body.scrollTop = 0; return; }
        ui.body.scrollTop += target.getBoundingClientRect().top - ui.body.getBoundingClientRect().top - 10;
      };
      A.onTick = scrollEnd;

      // ----- 그리기 -----
      const aiB = (inner) => `<div class="msg-ai"><span class="av">AI</span><div class="col">${inner}</div></div>`;
      const typed = (key, label, text) => `<div class="b">${label ? `<span class="t">${label}</span>` : ''}<span data-type="${key}">${esc(text)}</span></div>`;
      const queue = []; // 이번에 새로 칠 말

      function renderChat() {
        queue.length = 0;
        const out = [];
        const rounds = S.st.rounds;
        if (!rounds.length && S.mode !== 'summary') {
          out.push(aiB(`<div class="b">${esc(S.st.question ? '좋아, 붙어 보자. 먼저 네 입장과 근거를 써 줘. 네 생각을 읽고 반론을 낼게.' : '선생님이 아직 논제를 정하지 않았어요. 잠시 기다려 주세요.')}</div>`));
        }
        let lv = 0;
        rounds.forEach((r, ri) => {
          const isLast = ri === rounds.length - 1;
          const fresh = S.fresh && isLast;
          out.push(`<div class="msg-sys">${r.round}라운드</div>`);
          out.push(`<div class="msg-me"><small>${POS[r.position] || ''} · 입장</small>${esc(r.stance)}\n${r.reasons.map((x, i) => `${'①②③'[i]} ${esc(x)}`).join('\n')}</div>`);
          if (r.ai.rebuttal_check) {
            out.push(aiB(typed(`rc${ri}`, '내 응답에 대한 AI의 답', r.ai.rebuttal_check)));
            if (fresh) queue.push([`rc${ri}`, r.ai.rebuttal_check]);
          }
          const nl = SP.pressure(rounds.slice(0, ri + 1));
          if (nl > lv) out.push(`<div class="msg-sys">${esc(SP.SWEAT_LINES[nl])}</div>`);
          lv = nl;
          (r.ai.counters || []).forEach((c, ci) => {
            const done = (r.marks || []).find((x) => x.id === c.id);
            const key = `c${ri}_${ci}`;
            if (fresh) queue.push([key, c.text]);
            const interactive = isLast && S.mode === 'respond' && !S.fresh;
            if (!interactive) {
              out.push(aiB(typed(key, `반론 ${ci + 1}`, c.text)));
              if (done) out.push(`<div class="msg-me"><small>반론 ${ci + 1}${done.choice === 'accept' ? '을 받아들임' : '에 반박'}</small>${esc(done.reason)}</div>`);
              return;
            }
            const m = S.marks[c.id] || {};
            out.push(aiB(`${typed(key, `반론 ${ci + 1}`, c.text)}
              <div class="chips" data-id="${c.id}">
                <button class="chip ${m.choice === 'accept' ? 'on' : ''}" data-v="accept">받아들이기</button>
                <button class="chip ${m.choice === 'rebut' ? 'on' : ''}" data-v="rebut">반박하기</button>
              </div>`));
            if (m.choice) {
              out.push(`<div class="draft"><textarea class="field" data-reason="${c.id}" maxlength="300" rows="2" aria-label="반론 ${ci + 1}에 대한 내 응답"
                placeholder="${m.choice === 'accept' ? '받아들인다면, 내 입장이나 근거를 어떻게 고칠까요?' : '이 반론의 어디가 왜 틀렸나요?'}">${esc(m.reason || '')}</textarea></div>`);
            }
          });
          if ((r.ai.questions || []).length) {
            out.push(aiB(r.ai.questions.map((q, qi) => {
              const key = `q${ri}_${qi}`;
              if (fresh) queue.push([key, q]);
              return `<div class="q">? 생각해 볼 질문 · <span data-type="${key}">${S.fresh && isLast ? '' : esc(q)}</span></div>`;
            }).join('')));
          }
        });
        if (S.mode === 'summary' && rounds.length) out.push(summaryCard());
        if (S.alert) out.push(`<div class="msg-sys alert" role="alert">${esc(S.alert.msg)}${S.alert.q ? `<b>${esc(S.alert.q)}</b>` : ''}</div>`);
        if (S.waiting) out.push(aiB('<div class="b"><span class="typing"><i></i><i></i><i></i></span></div>'));
        chat.innerHTML = out.join('');
        if (S.fresh) for (const [key] of queue) chat.querySelector(`[data-type="${key}"]`).textContent = '';

        chat.querySelectorAll('.chips[data-id]').forEach((g) => g.querySelectorAll('button').forEach((b) => (b.onclick = () => {
          S.marks[g.dataset.id] = { ...(S.marks[g.dataset.id] || {}), choice: b.dataset.v };
          draw(false);
          const t = chat.querySelector(`[data-reason="${g.dataset.id}"]`);
          if (t) t.focus();
        })));
        chat.querySelectorAll('[data-reason]').forEach((t) => {
          SP.noPaste(t);
          SP.counter(t, 10, 300);
          t.oninput = () => { S.marks[t.dataset.reason] = { ...(S.marks[t.dataset.reason] || {}), reason: t.value }; renderFoot(); };
        });
      }

      function summaryCard() {
        const rounds = S.st.rounds, first = rounds[0], last = rounds[rounds.length - 1];
        const all = rounds.flatMap((r) => r.marks || []);
        const lv = SP.pressure(rounds);
        const title = ['탐색 완료', '첫 흔들림!', 'AI가 움찔했다!', 'AI가 흔들린다!', 'MAX까지 한 칸!', '흔들림 MAX!'][lv];
        const trail = rounds.map((r, i) => {
          const end = SP.pressure(rounds.slice(0, i + 1));
          const gain = end - SP.pressure(rounds.slice(0, i));
          return `<li><span>ROUND ${r.round}</span><b>+${gain}칸</b><span>응답 ${r.marks?.length || 0}개</span></li>`;
        }).join('');
        return `<div class="sumcard finish-card">
          <div class="scoreboard">
            <div class="score-label">FINAL · ${rounds.length}라운드 완료</div>
            <h2>${title}</h2>
            <div class="score-line"><strong>${lv}<small> / 5</small></strong>
              <div>AI 흔들림<div class="score-bars" aria-hidden="true">${[1,2,3,4,5].map(i => `<i class="${i <= lv ? 'filled' : ''}" style="--i:${i}"></i>`).join('')}</div></div>
            </div>
            <ol>${trail}</ol>
          </div>
          ${last.ai.finalReview ? `<h3>마지막 응답에 대한 AI의 답</h3>
            <p style="white-space:pre-wrap">${esc(last.ai.finalReview.text)}</p>` : ''}
          <h3>내 경기 정리</h3>
          <div class="hint" style="margin-bottom:6px">손글씨 논증문을 쓸 때 개요로 보세요. 문장은 내가 새로 써요.</div>
          <div class="srow"><span>처음 입장</span><span>${POS[first.position]} · ${esc(first.stance)}</span></div>
          <div class="srow"><span>반론 응답</span><span>받아들임 ${all.filter((m) => m.choice === 'accept').length} · 반박 ${all.filter((m) => m.choice === 'rebut').length}</span></div>
          <div class="srow"><span>최종 입장</span><span><b>${POS[last.position]} · ${esc(last.stance)}</b><br><span class="sub">근거: ${last.reasons.map(esc).join(' / ')}</span></span></div>
          <div class="hint" style="margin-top:8px">이 정리는 '내 기록'에서 다시 볼 수 있어요.</div></div>`;
      }

      function renderComposer() {
        const open = (S.mode === 'write' || S.mode === 'write-next') && !!S.st.question;
        composer.classList.toggle('hidden', !open);
        if (!open) return;
        const n = S.st.rounds.length, f = S.form;
        composer.innerHTML = `<h2>${n ? `${n + 1}라운드 · 고친 입장과 근거` : '내 생각 쓰기'}</h2>
          <div class="hint">${n ? '받은 반론과 질문을 떠올리며 고쳐 보세요. 그대로 둬도 돼요.' : '내 생각을 먼저 써야 AI가 반론을 내요. AI는 글을 대신 써 주지 않아요.'}</div>
          <span class="lbl">내 입장</span>
          <div class="chips" id="sp-pos">${Object.entries(POS).map(([k, v]) => `<button class="chip ${f.position === k ? 'on' : ''}" data-v="${k}">${v}</button>`).join('')}</div>
          <label class="lbl" for="sp-stance">입장을 한 문장으로 (10자 이상)</label>
          <textarea class="field" id="sp-stance" maxlength="300" rows="2">${esc(f.stance)}</textarea>
          <div class="reasons">${f.reasons.map((x, i) => `<label class="lbl" for="sp-r${i}">근거 ${i + 1} (20자 이상)</label><textarea class="field" id="sp-r${i}" data-i="${i}" maxlength="300" rows="2">${esc(x)}</textarea>`).join('')}</div>
          ${f.reasons.length < 3 ? '<button class="btn small" id="sp-add" style="margin-top:10px">+ 근거 하나 더</button>' : ''}`;
        const pin = () => A.stancePin(f.position, f.stance, f.reasons);
        composer.querySelectorAll('#sp-pos button').forEach((b) => (b.onclick = () => {
          f.position = b.dataset.v;
          composer.querySelectorAll('#sp-pos button').forEach((x) => x.classList.toggle('on', x === b));
          renderFoot(); pin();
        }));
        const st = composer.querySelector('#sp-stance');
        SP.noPaste(st); SP.counter(st, 10, 300);
        st.oninput = () => { f.stance = st.value; renderFoot(); pin(); };
        composer.querySelectorAll('[data-i]').forEach((t) => {
          SP.noPaste(t); SP.counter(t, 20, 300);
          t.oninput = () => { f.reasons[Number(t.dataset.i)] = t.value; renderFoot(); pin(); };
        });
        const add = composer.querySelector('#sp-add');
        if (add) add.onclick = () => { f.reasons.push(''); renderComposer(); renderFoot(); composer.querySelector('#sp-r2').focus(); };
        pin();
      }

      const writeOk = () => S.form.position && S.form.stance.trim().length >= 10 &&
        S.form.reasons.filter((x) => x.trim().length >= 20).length >= 2 && S.form.reasons.every((x) => !x.trim() || x.trim().length >= 20);
      const marksOk = (r) => (r.ai.counters || []).every((c) => S.marks[c.id]?.choice && (S.marks[c.id].reason || '').trim().length >= 10);

      function renderFoot() {
        const foot = ui.foot, last = S.st.rounds[S.st.rounds.length - 1];
        if (!S.st.question) { foot.innerHTML = '<span class="hint grow">논제가 정해지면 시작할 수 있어요.</span>'; return; }
        if (S.waiting) { foot.innerHTML = '<span class="hint grow">AI가 반론을 만드는 중…</span>'; return; }
        if (S.fresh) { foot.innerHTML = '<span class="hint grow">AI가 말하는 중… 말풍선을 누르면 바로 다 보여요.</span>'; return; }
        if (S.mode === 'write' || S.mode === 'write-next') {
          const ok = writeOk();
          foot.innerHTML = `<span class="hint grow">${ok ? '준비됐어요.' : '입장을 고르고, 한 문장과 근거 2개 이상을 채워 주세요.'}</span>
            ${S.mode === 'write-next' ? '<button class="btn" id="sp-back">반론 다시 보기</button>' : ''}
            <button class="btn primary" id="sp-go" ${ok ? '' : 'disabled'}>${S.st.rounds.length ? `${S.st.rounds.length + 1}라운드 시작 ▶` : '스파링 시작 ▶'}</button>`;
          foot.querySelector('#sp-go').onclick = () => sendRound(S.mode === 'write-next');
          const back = foot.querySelector('#sp-back');
          if (back) back.onclick = () => { S.mode = 'respond'; draw(); };
        } else if (S.mode === 'respond') {
          if (S.finishing) {
            foot.innerHTML = '<span class="hint grow" role="status">마지막 응답을 평가하고 있어요…</span>';
            return;
          }
          const can = marksOk(last), more = S.st.rounds.length < S.st.maxRounds;
          const left = (last.ai.counters || []).filter((c) => !(S.marks[c.id]?.choice && (S.marks[c.id].reason || '').trim().length >= 10)).length;
          foot.innerHTML = `<span class="hint grow">${can ? last.ai.counters.length ? '종료하면 AI가 마지막 응답을 평가해요. (AI 사용 1회)' : '경기를 정리할 수 있어요.' : `반론 ${left}개에 더 답해 주세요. (고르고 이유 10자 이상)`}</span>
            <button class="btn" id="sp-finish" ${can ? '' : 'disabled'}>경기 끝내기</button>
            ${more ? `<button class="btn primary" id="sp-next" ${can ? '' : 'disabled'}>${S.st.rounds.length + 1}라운드 ▶</button>` : ''}`;
          foot.querySelector('#sp-finish').onclick = finish;
          const nx = foot.querySelector('#sp-next');
          if (nx) nx.onclick = () => { S.form = { position: last.position, stance: last.stance, reasons: [...last.reasons] }; S.mode = 'write-next'; draw(); };
        } else {
          const more = S.st.rounds.length < S.st.maxRounds;
          foot.innerHTML = `<span class="hint grow">경기가 끝났어요.</span><button class="btn" id="sp-rec">내 기록 보기</button>${more ? '<button class="btn primary" id="sp-more">한 라운드 더</button>' : ''}`;
          foot.querySelector('#sp-rec').onclick = () => A.go('records');
          const m = foot.querySelector('#sp-more');
          if (m) m.onclick = () => { const l = S.st.rounds[S.st.rounds.length - 1]; S.form = { position: l.position, stance: l.stance, reasons: [...l.reasons] }; S.mode = 'write'; S.alert = null; draw(); };
        }
      }

      function draw(scroll = true) {
        if (!S.alive) return;
        A.setTop(roundTop(S));
        renderChat();
        renderComposer();
        renderFoot();
        if (S.mode !== 'write' && S.mode !== 'write-next') A.setExtra(null);
        if (scroll) requestAnimationFrame(scrollEnd);
      }

      async function playFresh() {
        S.fresh = true;
        draw();
        await A.typeAll(queue.map(([k, t]) => ({ el: chat.querySelector(`[data-type="${k}"]`), text: t })));
        if (!S.alive) return;
        S.fresh = false;
        draw(false);
        // 타이핑이 끝나면 새 라운드의 첫 답부터 읽을 수 있게 한다.
        requestAnimationFrame(() => {
          const first = chat.querySelector('[data-type="rc' + (S.st.rounds.length - 1) + '"]')?.closest('.msg-ai');
          if (first) ui.body.scrollTop += first.getBoundingClientRect().top - ui.body.getBoundingClientRect().top - 12;
          else scrollEnd();
        });
      }

      // ----- 서버 -----
      const currentMarks = () => {
        const last = S.st.rounds[S.st.rounds.length - 1];
        return (last?.ai.counters || []).map((c) => ({ id: c.id, choice: S.marks[c.id]?.choice, reason: (S.marks[c.id]?.reason || '').trim() }));
      };
      async function sendRound(withMarks) {
        S.alert = null;
        const body = { position: S.form.position, stance: S.form.stance.trim(), reasons: S.form.reasons.map((x) => x.trim()).filter(Boolean), marks: withMarks ? currentMarks() : undefined };
        const before = SP.pressure(S.st.rounds);
        S.waiting = true; S.mode = 'waiting'; draw();
        try {
          const r = await api('/api/s/sparring/round', { method: 'POST', body });
          if (!S.alive) return;
          S.waiting = false;
          if (r.blocked) {
            S.alert = { msg: r.message, q: r.question };
            await reload(false);
            const last = S.st.rounds[S.st.rounds.length - 1];
            S.mode = withMarks && last && !last.marks.length ? 'write-next' : 'write';
            draw();
            return;
          }
          if (r.notice) toast(r.notice);
          A.bumpUsed();
          await reload(false);
          S.marks = {};
          S.mode = 'respond';
          const n = S.st.rounds.length;
          await A.band(`ROUND ${n}`, n === 1 ? 'FIRST' : 'NEXT', 'FIGHT');
          if (!S.alive) return;
          A.punch();
          A.setLevel(SP.pressure(S.st.rounds));
          if (SP.pressure(S.st.rounds) > before) A.fig && A.fig.look('down', 900);
          A.refresh().then(() => S.alive && A.mode === 'sparring' && A.setExtra(null)).catch(() => {});
          await playFresh();
        } catch (e) {
          if (!S.alive) return;
          S.waiting = false;
          S.alert = { msg: e.message };
          S.mode = withMarks ? 'write-next' : 'write';
          draw();
        }
      }
      async function finish() {
        if (S.finishing) return;
        S.finishing = true;
        chat.inert = true;
        renderFoot();
        try {
          const r = await api('/api/s/sparring/finish', { method: 'POST', body: { marks: currentMarks() } });
          if (!S.alive) return;
          if (r.blocked) { S.alert = { msg: r.message }; draw(); return; }
          S.st.rounds = r.rounds;
          if (r.evaluated) A.bumpUsed();
          A.setLevel(SP.pressure(r.rounds));
          S.mode = 'summary'; S.alert = null;
          await A.band(SP.pressure(r.rounds) === 5 ? 'MAX!' : 'FINISH', 'GOOD', 'GAME');
          if (!S.alive) return;
          draw();
          A.refresh().catch(() => {});
        } catch (e) { S.alert = { msg: e.message }; draw(); }
        finally { S.finishing = false; chat.inert = false; if (S.alive) renderFoot(); }
      }
      async function reload(redraw = true) {
        const r = await api('/api/s/sparring');
        if (!S.alive) return;
        S.st = r;
        view.querySelector('h1').textContent = r.question || '선생님이 아직 논제를 정하지 않았어요.';
        if (!redraw) return;
        const last = r.rounds[r.rounds.length - 1];
        if (!last) S.mode = 'write';
        else if (!last.marks.length && (last.ai.counters || []).length) S.mode = 'respond';
        else S.mode = 'summary';
        if (last && S.mode === 'summary') S.form = { position: last.position, stance: last.stance, reasons: [...last.reasons] };
        A.setLevel(SP.pressure(r.rounds), { fx: false });
        draw();
      }
      await reload();
    },
    unmount() { if (this.S) this.S.alive = false; },
  });

  function roundTop(S) {
    const rounds = S ? S.st.rounds.length : (A.lesson?.sparring || []).length;
    const max = S ? S.st.maxRounds : 3;
    const mode = S ? S.mode : 'write';
    const cur = mode === 'respond' || mode === 'summary' ? Math.max(1, rounds) : Math.min(max, rounds + 1);
    const dots = Array.from({ length: max }, (_, i) => `<i class="${i < cur ? 'on' : ''}"></i>`).join('');
    return { html: `<div class="big">${mode === 'summary' ? 'FINISH' : `ROUND ${cur}`}</div><div class="round-dots" style="margin-top:8px">${dots}</div>` };
  }
})();
