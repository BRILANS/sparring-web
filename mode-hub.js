// 종목 고르기
(function () {
  const A = window.ARENA, { esc } = SP;
  const LIST = [
    ['detective', '01', '오류 탐정', 'AI가 쓴 글에 숨은 반칙(논리적 오류)을 찾아요'],
    ['agree', '02', '동의 실험', 'AI에게 반박해 보고, 얼마나 쉽게 생각을 바꾸는지 지켜봐요'],
    ['sparring', '03', '생각 스파링', '내 입장과 근거를 먼저 쓰고, AI의 반론에 맞서요'],
    ['records', '04', '내 기록', '지난 경기의 정리를 다시 봐요'],
  ];
  A.register('hub', {
    top: () => ({ k: `${A.st.session.lessonNo}차시`, big: 'READY' }),
    async mount(view) {
      const { body } = A.frame(view, { kicker: '종목 고르기', title: '오늘은 어떤 종목으로 붙어 볼까?', foot: false });
      const q = A.st.session.question || A.st.session.topic || '';
      const done = {
        detective: !!A.lesson?.detective?.answers?.length,
        agree: !!Object.keys(A.lesson?.agree?.counts || {}).length,
        sparring: !!(A.lesson?.sparring || []).length,
      };
      body.innerHTML = `${q ? `<p class="hint" style="margin:0 0 14px">오늘의 논제 · ${esc(q)}</p>` : ''}
        <nav class="menu">${LIST.map(([k, n, name, d]) => {
          const on = A.allowed(k);
          const st = k === 'records' ? '언제나' : !on ? '잠김' : done[k] ? '끝냄 ✓' : '열림';
          return `<a href="#${k}" data-k="${k}" class="${on ? '' : 'off'}" ${on ? '' : 'aria-disabled="true"'}><span class="n">${n}</span><div><b>${name}</b><span class="d">${d}</span></div><span class="st">${st}</span></a>`;
        }).join('')}</nav>
        <p class="hint" style="margin-top:16px">선생님이 연 종목만 고를 수 있어요. 잠긴 종목은 흐리게 보여요.</p>`;
      body.querySelectorAll('.menu a').forEach((a) => (a.onclick = (e) => { e.preventDefault(); A.go(a.dataset.k); }));
      const h = view.querySelector('h1');
      h.insertAdjacentHTML('beforeend', '<span class="caret"></span>');
    },
  });
})();
