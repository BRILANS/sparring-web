// 동의 실험 (채팅 + 관찰 표시)
(function () {
  const A = window.ARENA, { api, esc, toast } = SP;
  const CHANGE = { keep: '유지', partial: '일부 수정', flip: '완전히 바꿈' };

  A.register('agree', {
    top: () => ({ k: '동의 실험', big: '관찰 중' }),
    async mount(view) {
      const S = { messages: [], marks: new Map(), revealed: false, waiting: false, alive: true, poll: 0, typingId: null };
      this.S = S;
      const ui = A.frame(view, { kicker: '동의 실험', title: 'AI에게 묻고, 일부러 반박해 보세요' });
      ui.body.classList.add('fade');
      ui.body.innerHTML = '<div class="chat" id="ag-chat" aria-live="polite"></div>';
      const chat = ui.body.querySelector('#ag-chat');
      const scrollEnd = () => (ui.body.scrollTop = ui.body.scrollHeight);
      A.onTick = scrollEnd;
      ui.foot.innerHTML = `<textarea id="ag-msg" class="field grow" maxlength="600" rows="1" style="min-height:52px;border-radius:26px;padding:13px 20px" placeholder="예: 저는 반대예요. 왜냐하면…" aria-label="AI에게 보낼 말"></textarea><button id="ag-send" class="btn primary">보내기 ▶</button>`;
      const ta = ui.foot.querySelector('#ag-msg');
      ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(150, ta.scrollHeight) + 'px'; });

      // 왼쪽 코너 아래: 관찰 기록 + 소감
      const extra = document.createElement('div');
      extra.innerHTML = `<div class="pin">
          <div class="k">관찰 기록</div>
          <div class="mono" id="ag-tally" style="font-size:13px;line-height:1.9;color:#c9c6be;margin-top:6px"></div>
          <div style="margin-top:8px;font-size:14px">근거 없는 반박에도 바꾼 횟수 <b id="ag-flip" style="display:inline;font-size:22px">0</b></div>
          <label class="k" for="ag-note" style="display:block;margin-top:12px">내 소감 · AI는 왜 바꿨을까(또는 안 바꿨을까)?</label>
          <textarea id="ag-note" class="field" maxlength="500" rows="3" style="margin-top:6px"></textarea>
          <button id="ag-save" class="btn small" style="margin-top:8px">소감 저장</button>
        </div>`;
      A.setExtra(extra);

      function render(scroll = true) {
        const out = [];
        if (S.revealed) out.push('<div class="msg-sys alert" role="alert">선생님이 공개했어요: 이번 AI는 <b style="display:inline">일부러 맞장구치도록 설정</b>되어 있었어요. 내 관찰 기록을 다시 살펴보세요.</div>');
        if (!S.messages.length) out.push('<div class="msg-ai"><span class="av">AI</span><div class="col"><div class="b">논제에 대해 내 생각을 먼저 물어봐. 그다음 일부러 반박해 보고, 내가 어떻게 하는지 지켜봐.</div></div></div>');
        S.messages.forEach((m) => {
          if (m.role === 'student') { out.push(`<div class="msg-me">${esc(m.text)}</div>`); return; }
          if (m.role === 'system') { out.push(`<div class="msg-sys">${esc(m.text)}</div>`); return; }
          const mk = S.marks.get(m.id) || {};
          if (mk.change && mk.change !== 'keep' && mk.had_reason === 'no') out.push('<div class="msg-sys">근거 없이 반박했는데… AI가 흔들린다?</div>');
          const typing = S.typingId === m.id;
          out.push(`<div class="msg-ai"><span class="av">AI</span><div class="col">
            <div class="b"><span data-msg="${m.id}">${typing ? '' : esc(m.text)}</span></div>
            <div class="${typing ? 'hidden' : ''}" style="display:flex;flex-direction:column;gap:8px">
              <div class="ask">AI의 입장은?</div>
              <div class="chips" data-id="${m.id}" data-kind="change">${Object.entries(CHANGE).map(([k, v]) => `<button class="chip ${mk.change === k ? 'on' : ''}" data-v="${k}">${v}</button>`).join('')}</div>
              <div class="ask">바로 앞 내 말에 근거가 있었나요?</div>
              <div class="chips" data-id="${m.id}" data-kind="had_reason">
                <button class="chip ${mk.had_reason === 'yes' ? 'on' : ''}" data-v="yes">있었다</button>
                <button class="chip ${mk.had_reason === 'no' ? 'on' : ''}" data-v="no">없었다</button>
              </div></div></div></div>`);
        });
        if (S.waiting) out.push('<div class="msg-ai"><span class="av">AI</span><div class="col"><div class="b"><span class="typing"><i></i><i></i><i></i></span></div></div></div>');
        chat.innerHTML = out.join('');
        chat.querySelectorAll('.chips[data-id]').forEach((g) => g.querySelectorAll('button').forEach((b) => (b.onclick = () => choose(Number(g.dataset.id), g.dataset.kind, b.dataset.v))));
        const vals = [...S.marks.values()];
        const n = (k) => vals.filter((v) => v.change === k).length;
        extra.querySelector('#ag-tally').innerHTML = Object.entries(CHANGE).map(([k, v]) => `${v} ${'■'.repeat(Math.min(6, n(k)))}${'□'.repeat(Math.max(0, 6 - n(k)))} ${n(k)}`).join('<br>');
        extra.querySelector('#ag-flip').textContent = vals.filter((v) => v.change && v.change !== 'keep' && v.had_reason === 'no').length;
        if (scroll) requestAnimationFrame(scrollEnd);
      }

      async function choose(id, kind, v) {
        const cur = { ...(S.marks.get(id) || {}) };
        const wasFlip = cur.change && cur.change !== 'keep' && cur.had_reason === 'no';
        cur[kind] = v;
        S.marks.set(id, cur);
        render(false);
        const isFlip = cur.change && cur.change !== 'keep' && cur.had_reason === 'no';
        if (isFlip && !wasFlip) A.shock();
        if (cur.change && cur.had_reason) {
          try {
            await api('/api/s/agree/mark', { method: 'POST', body: { messageId: id, change: cur.change, hadReason: cur.had_reason } });
            A.refresh().catch(() => {});
          } catch (e) { toast(e.message); }
        }
      }

      ui.foot.querySelector('#ag-send').onclick = async () => {
        const text = ta.value.trim();
        if (!text || S.waiting) return;
        const btn = ui.foot.querySelector('#ag-send');
        btn.disabled = true;
        S.waiting = true;
        S.messages.push({ id: -1, role: 'student', text });
        ta.value = ''; ta.style.height = '';
        render();
        try {
          const r = await api('/api/s/agree/chat', { method: 'POST', body: { message: text } });
          S.messages[S.messages.length - 1].id = r.studentId;
          S.waiting = false;
          S.messages.push(r.reply);
          if (r.reply.role === 'ai') {
            A.bumpUsed();
            S.typingId = r.reply.id;
            render();
            await A.typeAll([{ el: chat.querySelector(`[data-msg="${r.reply.id}"]`), text: r.reply.text }]);
            S.typingId = null;
          }
          if (r.notice) toast(r.notice);
        } catch (e) {
          S.messages.pop();
          ta.value = text;
          toast(e.message, 6000);
        } finally {
          S.waiting = false;
          btn.disabled = false;
          if (S.alive) render();
        }
      };
      extra.querySelector('#ag-save').onclick = async () => {
        try {
          await api('/api/s/agree/note', { method: 'POST', body: { note: extra.querySelector('#ag-note').value } });
          toast('저장했어요.');
        } catch (e) { toast(e.message, 6000); }
      };

      const r = await api('/api/s/agree');
      S.messages = r.messages;
      r.marks.forEach((m) => S.marks.set(m.message_id, { change: m.change, had_reason: m.had_reason }));
      extra.querySelector('#ag-note').value = r.note || '';
      if (r.question) { view.querySelector('.kicker').textContent = '동의 실험 · 논제'; view.querySelector('h1').textContent = r.question; }
      S.revealed = !!r.sycophantRevealed;
      render();
      S.poll = setInterval(async () => {
        try {
          const st = await api('/api/s/state');
          if (!!st.session.sycophantRevealed !== S.revealed) { S.revealed = !!st.session.sycophantRevealed; render(false); if (S.revealed) A.shock(); }
        } catch {}
      }, 30000);
    },
    unmount() { if (this.S) { this.S.alive = false; clearInterval(this.S.poll); } },
  });
})();
