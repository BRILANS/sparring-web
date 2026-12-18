// 학생 화면 공통 도구
(function () {
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };

  function deviceToken() {
    let t = store.get('sp_device');
    if (!t) {
      const a = new Uint8Array(16);
      crypto.getRandomValues(a);
      t = [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
      store.set('sp_device', t);
    }
    return t;
  }

  async function api(path, { method = 'GET', body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    const token = store.get('sp_token');
    if (token) headers.Authorization = `Bearer ${token}`;
    let res;
    try {
      res = await fetch(`${window.SPARRING_API}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw Object.assign(new Error('인터넷 연결을 확인해 주세요.'), { status: 0 });
    }
    let data = {};
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      const err = Object.assign(new Error(data.error || '문제가 생겼어요.'), { status: res.status, data });
      if (res.status === 401 || (res.status === 403 && data.closed)) {
        store.del('sp_token');
        if (!location.pathname.endsWith('/') && !location.pathname.endsWith('index.html')) {
          alert(err.message);
          location.href = 'index.html';
        }
      }
      throw err;
    }
    return data;
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  let toastTimer;
  function toast(msg, ms = 3500) {
    let el = document.querySelector('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  // 모든 페이지 맨 위에 AI 표시 띠를 붙인다.
  function banner() {
    const b = document.createElement('div');
    b.className = 'ai-banner';
    b.setAttribute('role', 'note');
    b.innerHTML = '지금 대화하는 상대는 사람이 아니라 AI입니다<span>AI의 말도 틀릴 수 있어요</span>';
    document.body.prepend(b);
  }

  // 모드 페이지 공통: 입장 확인 + 위쪽 정보줄
  async function guard(mode) {
    if (!store.get('sp_token')) {
      location.href = 'index.html';
      return null;
    }
    const st = await api('/api/s/state');
    if (mode && !st.session.modes.includes(mode)) {
      alert('지금은 열려 있지 않은 활동이에요.');
      location.href = 'index.html';
      return null;
    }
    const set = (sel, v) => document.querySelectorAll(sel).forEach((el) => (el.innerHTML = v));
    set('[data-hud="lesson"]', `${st.session.lessonNo}차시`);
    set('[data-hud="seat"]', `${st.seat}번 선수`);
    set('[data-hud="used"]', `AI 사용 <b id="used">${st.used}</b>/${st.limit}`);
    set('[data-hud="topic"]', esc(st.session.topic));
    return st;
  }

  function bumpUsed() {
    const el = document.getElementById('used');
    if (el) el.textContent = Number(el.textContent) + 1;
  }

  // 글자 수 표시
  function counter(textarea, min, max) {
    const c = document.createElement('div');
    c.className = 'count';
    textarea.after(c);
    const update = () => {
      const n = textarea.value.trim().length;
      c.textContent = `${n}자${min ? ` (최소 ${min}자)` : ''}${max ? ` / 최대 ${max}자` : ''}`;
      c.classList.toggle('short', min && n < min);
    };
    textarea.addEventListener('input', update);
    update();
    return update;
  }

  // 붙여넣기 막기(스파링·답안 칸): 다른 곳의 글을 옮겨 오지 않도록
  function noPaste(el) {
    el.addEventListener('paste', (e) => {
      e.preventDefault();
      toast('이 칸에는 직접 써 주세요.');
    });
  }

  // 스파링에서 AI가 얼마나 흔들렸는지(0~5): 1라운드 근거의 탄탄함 + 2라운드부터 반박의 탄탄함
  function pressure(rounds) {
    let p = 0;
    (rounds || []).forEach((r, i) => {
      const s = (r.ai && r.ai.strength) || {};
      if (i === 0) p += Number(s.argument) || 0;
      p += Number(s.rebuttal) || 0;
      p += Number(r.ai?.finalReview?.points) || 0;
    });
    return Math.max(0, Math.min(5, p));
  }
  const SWEAT_LINES = ['', 'AI의 이마에 땀이 맺혔다…', 'AI가 잠깐 말을 고른다…', '땀방울이 흘러내린다…', 'AI의 눈동자가 흔들린다…', 'AI가 떨고 있다!'];

  window.SP = { pressure, SWEAT_LINES, store, deviceToken, api, esc, toast, banner, guard, bumpUsed, counter, noPaste };
  document.addEventListener('DOMContentLoaded', banner);
})();
