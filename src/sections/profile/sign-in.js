'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const staff = document.body.dataset.account === 'staff';
  const staffBase = document.body.dataset.staffBase || '';
  const form = byId('login-form');
  const password = byId('password');
  const button = byId('submit');
  const language = byId('language');
  const identifier = byId('email');
  if (staff) {
    identifier.type = 'text';
    identifier.autocapitalize = 'none';
    identifier.spellcheck = false;
  }
  const staffLabels = {
    hy: ['Լոգին կամ էլ․ հասցե', 'Ստուգեք լոգինը կամ էլ․ հասցեն և գաղտնաբառը։'],
    en: ['Login or email address', 'Check your login or email address and password.'],
    ru: ['Логин или электронная почта', 'Проверьте логин или адрес электронной почты и пароль.']
  };
  const labels = {
    hy: ['Մուտք','Աշխատակիցների մուտք','Էլ․ հասցե','Գաղտնաբառ','Ցույց տալ','Թաքցնել','Մուտք գործել','Ստուգում ենք…','Ստուգեք էլ․ հասցեն և գաղտնաբառը։','Մուտքը ժամանակավորապես անհասանելի է։','Չափազանց շատ փորձեր։ Փորձեք ավելի ուշ։','Գլխավոր էջ'],
    en: ['Sign in','Staff sign in','Email address','Password','Show','Hide','Sign in','Signing in…','Check your email and password.','Sign-in is temporarily unavailable.','Too many attempts. Try again later.','Home'],
    ru: ['Вход','Вход для сотрудников','Электронная почта','Пароль','Показать','Скрыть','Войти','Проверяем…','Проверьте почту и пароль.','Вход временно недоступен.','Слишком много попыток. Попробуйте позже.','Главная']
  };
  const requested = new URLSearchParams(location.search).get('lang');
  language.value = Object.hasOwn(labels, requested) ? requested : 'hy';
  let words;
  function translate() {
    words = labels[language.value];
    if (staff) [words[2], words[8]] = staffLabels[language.value];
    document.documentElement.lang = language.value;
    byId('heading').textContent = words[staff ? 1 : 0];
    document.title = byId('heading').textContent + ' | Smart Tech';
    byId('email-label').textContent = words[2];
    byId('password-label').textContent = words[3];
    byId('toggle').textContent = words[password.type === 'password' ? 4 : 5];
    button.textContent = words[button.disabled ? 7 : 6];
    byId('home').textContent = '← ' + words[11];
    byId('home').hidden = staff;
  }
  translate();
  language.onchange = translate;
  byId('toggle').onclick = () => {
    password.type = password.type === 'password' ? 'text' : 'password';
    translate();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    translate();
    const notice = byId('message');
    notice.textContent = '';
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
    try {
      const response = await fetch(staff ? staffBase+'/login' : '/api/auth/login', {
        method:'POST',headers:{'Content-Type':'application/json'},
        credentials:'same-origin',
        body: JSON.stringify({[staff ? 'login' : 'email']:identifier.value.trim(),password:password.value}),
        signal: controller ? controller.signal : undefined
      });
      if (!response.ok) {
        notice.textContent = words[response.status === 429 ? 10 : response.status >= 500 ? 9 : 8];
        return;
      }
      if (staff) {
        if (response.status !== 204) throw Error();
        location.replace(staffBase || '/');
      } else {
        const result = await response.json();
        location.replace(result.user?.username ? '/profile/'+encodeURIComponent(result.user.username) : '/profile');
      }
    } catch { notice.textContent = words[9]; }
    finally { if (timer) clearTimeout(timer); button.disabled = false; translate(); }
  };
  if (!staff) fetch('/api/auth/session',{cache:'no-store'}).then(r=>r.json()).then(data=>{
    if (data.authenticated) location.replace('/profile');
  }).catch(()=>{});
})();
