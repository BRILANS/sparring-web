// 종목 고르기
(function () {
  const A = window.ARENA, { esc } = SP;
  const LIST = [
    ['detective', '오류 탐정', 'AI가 쓴 글에 숨은 반칙(논리적 오류)을 찾아요'],
    ['agree', '동의 실험', 'AI에게 반박해 보고, 얼마나 쉽게 생각을 바꾸는지 지켜봐요'],
    ['sparring', '생각 스파링', '내 입장과 근거를 먼저 쓰고, AI의 반론에 맞서요'],
    ['records', '내 기록', '지난 경기의 정리를 다시 봐요'],
  ];
  A.register('hub', {
    top: () => ({ k: `${A.st.session.lessonNo}차시`, big: 'READY' }),
    async mount(view) {
      const { body } = A.frame(view, { kicker: '종목 고르기', title: '어떤 종목으로 붙어 볼까?', foot: false });
      const q = A.st.session.question || A.st.session.topic || '';
      const done = A.doneMap();
      const icons = {
        detective: ['00111100000','01100110000','11000011000','11000011000','11000011000','01100110000','00111111000','00000011100','00000001110','00000000111','00000000011'],
        agree: ['01111111000','11000001100','10101010100','11000001100','01111111000','00110000011','00100000011','00011000011','00001111110','00000001100','00000000100'],
        sparring: ['00011111000','00111111100','01111111110','01111111110','01111111110','11011111110','11101111100','01111111000','00111111000','00000000000','00111111000'],
        records: ['01111111110','01000000010','11101111010','01000000010','11101111010','01000000010','11101110010','01000000010','11100000010','01000000010','01111111110'],
      };
      const icon = k => `<svg aria-hidden="true" viewBox="0 0 33 33" fill="currentColor">${icons[k].map((row,y) =>
        [...row].map((bit,x) => bit === '1' ? `<circle cx="${3*x+1.5}" cy="${3*y+1.5}" r="1.25"/>` : '').join('')).join('')}</svg>`;
      body.innerHTML = `${q ? `<p class="hint" style="margin:0 0 14px">오늘의 논제 · ${esc(q)}</p>` : ''}
        <nav class="menu">${LIST.map(([k, name, d]) => {
          const on = A.allowed(k);
          const st = k === 'records' ? '언제나' : !on ? '잠김' : done[k] ? '완료 ✓' : k === 'sparring' && A.lesson?.sparring?.length ? '진행 중' : '열림';
          return `<a href="#${k}" data-k="${k}" class="${on ? '' : 'off'}" ${on ? '' : 'aria-disabled="true"'}><span class="n">${icon(k)}</span><div><b>${name}</b><span class="d">${d}</span></div><span class="st">${st}</span></a>`;
        }).join('')}</nav>
        <p class="hint" style="margin-top:16px">선생님이 연 종목만 고를 수 있어요. 잠긴 종목은 흐리게 보여요.</p>`;
      body.querySelectorAll('.menu a').forEach((a) => (a.onclick = (e) => { e.preventDefault(); A.go(a.dataset.k, { intro: true }); }));
      body.querySelectorAll('.menu a:not(.off)').forEach(a => {
        const react = () => A.fig?.look(({detective:'left', agree:'right', sparring:'down', records:'left'})[a.dataset.k], 800);
        a.onpointerenter = a.onfocus = react;
      });
      const h = view.querySelector('h1');
      h.insertAdjacentHTML('beforeend', '<span class="caret"></span>');
    },
  });
})();
