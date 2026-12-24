const THEME_KEY = "openimtcalc_theme_mode";
const themeButtons = document.querySelectorAll(".theme-opt");
const metaThemeColor = document.getElementById("metaThemeColor");
const themeStatusNote = document.getElementById("themeStatusNote");

const storage = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} }
};

function resolveTheme(mode) {
  if (mode === "dark" || mode === "light") {
    return { theme: mode, source: mode === "dark" ? "тёмная (вручную)" : "светлая (вручную)" };
  }
  const mqDark = window.matchMedia?.("(prefers-color-scheme: dark)");
  const mqLight = window.matchMedia?.("(prefers-color-scheme: light)");
  if (mqDark?.matches) return { theme: "dark", source: "авто · система (тёмная)" };
  if (mqLight?.matches) return { theme: "light", source: "авто · система (светлая)" };
  const h = new Date().getHours();
  const theme = (h < 7 || h >= 20) ? "dark" : "light";
  return { theme, source: "авто · по времени (" + (theme === "dark" ? "ночь" : "день") + ")" };
}

let currentThemeMode = storage.get(THEME_KEY) || "auto";

function applyThemeMode(mode) {
  const { theme, source } = resolveTheme(mode);
  document.documentElement.setAttribute("data-theme", theme);
  if (metaThemeColor) metaThemeColor.setAttribute("content", theme === "dark" ? "#06121f" : "#f1f5f9");
  if (themeStatusNote) themeStatusNote.textContent = "Тема: " + source;
  themeButtons.forEach((btn) => {
    const active = btn.dataset.themeMode === mode;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

applyThemeMode(currentThemeMode);
themeButtons.forEach((btn) => btn.addEventListener("click", () => {
  currentThemeMode = btn.dataset.themeMode || "auto";
  storage.set(THEME_KEY, currentThemeMode);
  applyThemeMode(currentThemeMode);
}));

const mqDark = window.matchMedia?.("(prefers-color-scheme: dark)");
mqDark?.addEventListener?.("change", () => { if (currentThemeMode === "auto") applyThemeMode("auto"); });

const modeTabs = document.querySelectorAll(".mode-tab");
const modeSlider = document.getElementById("modeSlider");
const visceralSection = document.getElementById("visceralSection");
const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

let currentMode = "simple";
let onModeUpdate = null;

function setMode(mode) {
  currentMode = mode === "extended" ? "extended" : "simple";
  const ext = currentMode === "extended";
  document.body.classList.toggle("mode-extended", ext);
  modeTabs.forEach((tab, idx) => {
    const active = tab.dataset.mode === currentMode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
    if (active && modeSlider) modeSlider.style.transform = `translateX(${idx * 100}%)`;
  });
  setTxt("modeCaption", ext
    ? "Расширенный режим: талия (WHtR), пол, возраст, активность, BMR/TDEE и целевые ориентиры (рост из основного поля)."
    : "Калькулятор ИМТ с открытым исходным кодом и научно обоснованными ориентирами по сну, движению, питанию и метаболическому здоровью.");
  setTxt("controlsTitle", ext ? "Расширенный анализ" : "Обычный расчёт ИМТ");
  setTxt("controlsSub", ext ? "ИМТ + Трефетен + WHtR + BMR/TDEE" : "Индекс массы тела = вес (кг) / рост² (м²)");
  setTxt("modeChip", ext ? "Расширенный" : "Простой");
  visceralSection?.classList.toggle("hidden", !ext);
  if (typeof onModeUpdate === "function") onModeUpdate();
}
modeTabs.forEach((tab) => tab.addEventListener("click", () => setMode(tab.dataset.mode)));

const heightSlider = document.getElementById("heightSlider");
if (heightSlider) {
  const state = { height: 176, weight: 72, waist: 80, age: 22, gender: "male", pal: 1.25 };
  const recalcBtn = document.getElementById("recalcBtn");
  const actionPlanSection = document.getElementById("actionPlanSection");
  const healthAlertBanner = document.getElementById("healthAlertBanner");

  const bindRange = (idS, idI, key, min, max) => {
    const s = document.getElementById(idS), i = document.getElementById(idI);
    if (!s || !i) return;
    const normalizeInput = () => { i.value = state[key]; };
    s.addEventListener("input", () => {
      state[key] = parseFloat(s.value);
      i.value = state[key];
      update();
    });
    i.addEventListener("input", () => {
      const v = parseFloat(i.value);
      if (Number.isNaN(v)) return;
      const c = Math.min(max, Math.max(min, v));
      state[key] = c;
      s.value = c;
      update();
    });
    i.addEventListener("change", normalizeInput);
    i.addEventListener("blur", normalizeInput);
  };
  bindRange("heightSlider", "heightInput", "height", 120, 230);
  bindRange("weightSlider", "weightInput", "weight", 30, 200);
  bindRange("waistSlider", "waistInput", "waist", 45, 170);
  bindRange("ageSlider", "ageInput", "age", 14, 100);

  const bindSeg = (selector, thumbId, attr, onPick) => {
    const btns = document.querySelectorAll(selector);
    const thumb = document.getElementById(thumbId);
    btns.forEach((btn, idx) => btn.addEventListener("click", () => {
      btns.forEach((b) => { b.classList.remove("active"); b.setAttribute("aria-checked", "false"); });
      btn.classList.add("active");
      btn.setAttribute("aria-checked", "true");
      if (thumb) thumb.style.transform = `translateX(${idx * 100}%)`;
      onPick(btn.dataset[attr]);
      update();
    }));
  };
  bindSeg(".seg-btn", "genderThumb", "gender", (v) => { state.gender = v; });
  bindSeg(".act-btn", "activityThumb", "pal", (v) => { state.pal = parseFloat(v); });

  const scalePercent = (bmi) => {
    const c = Math.min(40, Math.max(14, bmi));
    if (c < 18.5) return ((c - 14) / 4.5) * 25;
    if (c < 25) return 25 + ((c - 18.5) / 6.5) * 25;
    if (c < 30) return 50 + ((c - 25) / 5) * 25;
    return 75 + ((c - 30) / 10) * 25;
  };

  const fillPlan = (p) => {
    setTxt("actionPlanBadge", p.badge);
    setTxt("actionPlanTitle", p.title);
    setTxt("actionPlanLead", p.lead);
    setTxt("actionPlanFocus", p.focus);
    setTxt("planGymTitle", p.gym[0]); setTxt("planGymText", p.gym[1]);
    setTxt("planCardioTitle", p.cardio[0]); setTxt("planCardioText", p.cardio[1]);
    setTxt("planDietTitle", p.diet[0]); setTxt("planDietText", p.diet[1]);
    setTxt("planRecoveryTitle", p.rec[0]); setTxt("planRecoveryText", p.rec[1]);
  };

  function update() {
    const isExtended = currentMode === "extended";
    const h = state.height / 100;
    const bmi = state.weight / (h * h);
    const r = bmi.toFixed(1);
    const maxWNum = 24.9 * h * h;
    const minW = (18.5 * h * h).toFixed(1);
    const maxW = maxWNum.toFixed(1);

    setTxt("bmiValue", r);
    setTxt("idealWeightRange", `${minW} – ${maxW} кг`);
    const marker = document.getElementById("scaleMarker");
    if (marker) marker.style.left = scalePercent(bmi) + "%";

    const ring = document.getElementById("ringProgress");
    if (ring) {
      const norm = Math.min(1, Math.max(0.08, (bmi - 13) / 27));
      ring.style.strokeDashoffset = (402.12 * (1 - norm)).toFixed(1);
    }

    const smartBmi = (1.3 * state.weight) / Math.pow(h, 2.5);
    const diff = smartBmi - bmi;
    const whtr = state.waist / state.height;
    const bmr = 10 * state.weight + 6.25 * state.height - 5 * state.age + (state.gender === "male" ? 5 : -161);
    const tdee = bmr * state.pal;

    const isTeen = isExtended && state.age < 18;
    const isSenior = isExtended && state.age >= 65;
    const waistHigh = isExtended && whtr >= 0.6;
    const waistWarn = isExtended && whtr >= 0.5 && whtr < 0.6;

    let targetCal = tdee, pMin, pMax;
    if (bmi < 18.5) {
      targetCal = tdee + (bmi < 16 ? 250 : 350);
      pMin = Math.round(state.weight * (isSenior ? 1.5 : 1.6));
      pMax = Math.round(state.weight * (isSenior ? 1.9 : 2.0));
    } else if (bmi < 25) {
      pMin = Math.round(state.weight * (isSenior ? 1.4 : 1.3));
      pMax = Math.round(state.weight * (isSenior ? 1.8 : 1.7));
    } else if (bmi < 30) {
      targetCal = Math.max(bmr, tdee - (waistHigh ? 500 : 400));
      pMin = Math.round(maxWNum * (isSenior ? 1.5 : 1.4));
      pMax = Math.round(maxWNum * (isSenior ? 1.9 : 1.8));
    } else {
      const cut = bmi < 35 ? 0.15 : 0.18;
      targetCal = Math.max(bmr, tdee - Math.round(tdee * cut));
      pMin = Math.round(maxWNum * (isSenior ? 1.4 : 1.2));
      pMax = Math.round(maxWNum * (isSenior ? 1.7 : 1.6));
    }

    setTxt("smartBmiValue", smartBmi.toFixed(1) + " кг/м²");
    setTxt("bmrValue", Math.round(bmr).toLocaleString("ru-RU") + " ккал");
    setTxt("tdeeValue", Math.round(tdee).toLocaleString("ru-RU") + " ккал");
    setTxt("targetCalValue", Math.round(targetCal).toLocaleString("ru-RU") + " ккал");
    setTxt("proteinRangeValue", `${pMin}–${pMax} г/сут`);
    setTxt("maxSafeWaist", "до " + Math.floor(state.height * 0.5) + " см");
    setTxt("bmiDiffText", (diff >= 0 ? "+" : "") + diff.toFixed(1) + " кг/м²");
    setTxt("whtrScoreBig", whtr.toFixed(2));

    const whtrBadge = document.getElementById("whtrBadge");
    if (whtrBadge) whtrBadge.className = "risk-pill " + (whtr < 0.5 ? "risk-safe" : whtr < 0.6 ? "risk-warn" : "risk-high");
    if (whtr < 0.5) {
      setTxt("whtrValue", whtr.toFixed(2) + " — Норма");
      setTxt("whtrBadge", "Низкий риск");
      setTxt("tofiVerdictShort", bmi < 25 ? "Скрытый риск не выявлен" : "Талия в норме");
      setTxt("tofiVerdictDetail", bmi < 25 ? "ИМТ и талия в безопасных границах" : "Но общий ИМТ выше нормы");
    } else if (whtr < 0.6) {
      setTxt("whtrValue", whtr.toFixed(2) + " — Повышен");
      setTxt("whtrBadge", "Повышенный риск");
      setTxt("tofiVerdictShort", bmi < 25 ? "Скрытый риск (TOFI)" : "Умеренная нагрузка");
      setTxt("tofiVerdictDetail", "Обхват талии превышает 0.5 × рост");
    } else {
      setTxt("whtrValue", whtr.toFixed(2) + " — Высокий");
      setTxt("whtrBadge", "Высокий риск");
      setTxt("tofiVerdictShort", "Высокий риск");
      setTxt("tofiVerdictDetail", "Показатель WHtR ≥ 0.60");
    }

    setTxt("bmiDiffExplain", state.height >= 188
      ? "Высокий рост: обычный ИМТ чуть завышает"
      : state.height <= 162 ? "Невысокий рост: обычный ИМТ чуть занижает" : "Средний рост: обе формулы близки");

    const waistNote = waistHigh
      ? ` Талия высокая (WHtR ${whtr.toFixed(2)}) — приоритет на висцеральный жир, сон и сахар крови.`
      : waistWarn ? ` Талия на границе (WHtR ${whtr.toFixed(2)}) — следи за обхватом талии.` : "";
    const ageNote = isTeen ? " До 18 лет используй взрослые пороги только как ориентир и сверяйся с врачом."
      : isSenior ? " После 65 лет не режь калории жёстко — береги мышцы и баланс." : "";

    const badge = document.getElementById("bmiBadge");
    const setAlert = (show, severe, tag, title, text) => {
      healthAlertBanner?.classList.toggle("hidden", !show);
      healthAlertBanner?.classList.toggle("severe", !!severe);
      if (show) { setTxt("alertPillTag", tag); setTxt("alertTitle", title); setTxt("alertText", text); }
    };

    const simpleDietText = `Ориентир: ${minW}–${maxW} кг по росту — цельные продукты, белок, овощи и клетчатка без жёстких диет.`;
    const simpleRecText = "Сон 7–9 ч, регулярное движение и контроль самочувствия; при жалобах — к врачу.";

    if (bmi < 16) {
      if (badge) { badge.className = "status-pill status-under"; badge.textContent = "Выраженный дефицит"; }
      setTxt("bmiSummary", "Выраженный дефицит массы — требуется осторожный старт и врач.");
      setAlert(true, true, `ИМТ ${r} · < 16.0`, "Осторожное восстановление массы", "Не гони калории резко и не нагружай тело до обследования у врача." + ageNote);
      setTxt("verdictText", "При ИМТ < 16.0 важно исключить анемию, проблемы с щитовидной железой и ЖКТ." + ageNote);
      fillPlan({
        badge: `ИМТ ${r} · Дефицит`, title: "Бережное восстановление массы", focus: "Восстановление",
        lead: `Ориентир: ${minW}–${maxW} кг (рост ${state.height} см).` + ageNote,
        gym: ["Лёгкий тонус", "1–2 спокойные тренировки в неделю без отказа."],
        cardio: ["Без бега и HIIT", "Только короткие прогулки для сна и аппетита."],
        diet: [isExtended ? `~${Math.round(targetCal)} ккал/сут` : "Дробное питание", isExtended ? `Белок ${pMin}–${pMax} г/сут, дробные порции, орехи и масла.` : simpleDietText],
        rec: ["Чек-ап и сон", isExtended ? "Сон 8–9 ч; проверь ОАК, ферритин, ТТГ, глюкозу." : simpleRecText]
      });
    } else if (bmi < 18.5) {
      if (badge) { badge.className = "status-pill status-under"; badge.textContent = "Дефицит массы"; }
      setTxt("bmiSummary", "Ниже диапазона ВОЗ (18.5–24.9 кг/м²).");
      setAlert(true, false, `ИМТ ${r} · 16.0–18.4`, "Безопасный набор массы", "Умеренный профицит, белок и силовые 2–4 раза в неделю." + ageNote);
      setTxt("verdictText", "Смотри среднее за неделю, а не колебания за сутки." + ageNote);
      fillPlan({
        badge: `ИМТ ${r} · Дефицит`, title: "Набор мышц без лишнего жира", focus: "Набор массы",
        lead: `Ориентир: ${minW}–${maxW} кг. Темп +0.25–0.5% веса в неделю.` + ageNote,
        gym: ["Базовые силовые", "2–4 раза в неделю с плавным ростом нагрузки."],
        cardio: ["Минимум кардио", "2–3 прогулки по 20–30 мин, без долгого кардио натощак."],
        diet: [isExtended ? `~${Math.round(targetCal)} ккал/сут` : "Плавный профицит", isExtended ? `Белок ${pMin}–${pMax} г/сут + калорийно плотная еда.` : simpleDietText],
        rec: ["Тренд веса", isExtended ? "Взвешивайся утром; при застое 2 недели добавь +150–200 ккал." : simpleRecText]
      });
    } else if (bmi < 25) {
      if (badge) { badge.className = "status-normal status-pill"; badge.textContent = "Норма"; }
      setTxt("bmiSummary", "В пределах нормы ВОЗ (18.5–24.9 кг/м²)." + waistNote);
      setAlert(waistHigh, waistHigh, `ИМТ ${r} · WHtR ${whtr.toFixed(2)}`, "Скрытый висцеральный риск (TOFI)", "ИМТ в норме, но талия высокая — проверь давление, сахар, липиды и сон." + ageNote);
      setTxt("verdictText", (isExtended ? "Оценивай также талию (WHtR < 0.50), сон и давление." : "Важнее всего регулярный сон, движение и самочувствие.") + ageNote);
      fillPlan({
        badge: `ИМТ ${r} · Норма`, title: "Поддержка формы", focus: waistHigh ? "Талия + метаболизм" : "Поддержание",
        lead: `Ориентир: ${minW}–${maxW} кг.` + waistNote + ageNote,
        gym: ["Силовые 2–4×/нед", "Поддержка мышц и чувствительности к инсулину."],
        cardio: ["150–300 мин/нед", "Ходьба, велосипед или плавание + разминки от сидения."],
        diet: [isExtended ? `~${Math.round(tdee)} ккал/сут` : "Баланс 80/20", isExtended ? `Белок ${pMin}–${pMax} г/сут, клетчатка ≥25 г, правило 80/20.` : simpleDietText],
        rec: ["Контроль", isExtended ? "Сон 7–9 ч; ориентир — талия, рабочие веса и самочувствие." : simpleRecText]
      });
    } else if (bmi < 30) {
      if (badge) { badge.className = "status-pill status-over"; badge.textContent = "Избыточная масса"; }
      setTxt("bmiSummary", "Диапазон 25.0–29.9 кг/м²." + waistNote);
      setAlert(true, waistHigh, `ИМТ ${r} · 25.0–29.9`, "Устойчивое снижение веса", "Умеренный дефицит, белок, клетчатка и силовые без голодовок." + waistNote + ageNote);
      setTxt("verdictText", "Жёсткие монодиеты повышают риск срыва и потери мышц." + ageNote);
      fillPlan({
        badge: `ИМТ ${r} · Избыток`, title: "Снижение жира без потери мышц", focus: "Снижение веса",
        lead: `Ориентир: ${minW}–${maxW} кг.` + waistNote + ageNote,
        gym: ["Силовые 2–3×/нед", "Защищают мышцы при дефиците калорий."],
        cardio: ["Шаги + кардио", "7–10 тыс. шагов/день и 150 мин умеренной нагрузки."],
        diet: [isExtended ? `~${Math.round(targetCal)} ккал/сут` : "Умеренный дефицит", isExtended ? `Белок ${pMin}–${pMax} г/сут (от нормы), ≥25 г клетчатки.` : simpleDietText],
        rec: ["Сон и тренд", isExtended ? "7–9 ч сна; сравнивай среднее за 7 дней." : simpleRecText]
      });
    } else if (bmi < 35) {
      if (badge) { badge.className = "status-pill status-obese"; badge.textContent = "Ожирение I степени"; }
      setTxt("bmiSummary", "Диапазон 30.0–34.9 кг/м²." + waistNote);
      setAlert(true, true, `ИМТ ${r} · I степень`, "Мягкая коррекция рисков", "Цель: −5–10% за 3–6 мес, беречь суставы, проверить АД, глюкозу и липиды." + ageNote);
      setTxt("verdictText", "Без ударных нагрузок и экстремального урезания еды." + ageNote);
      fillPlan({
        badge: `ИМТ ${r} · I степень`, title: "Постепенное снижение нагрузки", focus: "Снижение рисков",
        lead: "Фокус — −5–10% за 3–6 месяцев без травм и срывов." + waistNote + ageNote,
        gym: ["Тренажёры 2–3×/нед", "Щадящая техника без осевой перегрузки."],
        cardio: ["Щадящее кардио", "Ходьба, бассейн, велотренажёр вместо бега и прыжков."],
        diet: [isExtended ? `~${Math.round(targetCal)} ккал/сут` : "Мягкий дефицит", isExtended ? `Белок ${pMin}–${pMax} г/сут (от нормы), соль <5 г, сахар <10%.` : simpleDietText],
        rec: ["Базовый чекап", isExtended ? "АД, глюкоза/HbA1c, липидный профиль и сон 7–9 ч." : simpleRecText]
      });
    } else if (bmi < 40) {
      if (badge) { badge.className = "status-pill status-obese"; badge.textContent = "Ожирение II степени"; }
      setTxt("bmiSummary", "Диапазон 35.0–39.9 кг/м² — повышенная нагрузка на сердце и суставы.");
      setAlert(true, true, `ИМТ ${r} · II степень`, "Нужен очный контроль врача", "Сначала обследование (АД, гликемия, липиды, апноэ сна) и щадящий план." + ageNote);
      setTxt("verdictText", "Темп снижения веса лучше согласовать с терапевтом или эндокринологом." + ageNote);
      fillPlan({
        badge: `ИМТ ${r} · II степень`, title: "Чекап и защита суставов", focus: "Контроль + врач",
        lead: "Не гонись за быстрым отвесом — важнее безопасность и метаболизм." + ageNote,
        gym: ["Тренажёры 2×/нед", "Контроль пульса, без прыжков и тяжёлых приседов."],
        cardio: ["Низкий удар", "Спокойная ходьба, вода или велотренажёр."],
        diet: [isExtended ? `~${Math.round(targetCal)} ккал/сут` : "Без жёстких диет", isExtended ? `Белок ${pMin}–${pMax} г/сут (от нормы), убрать сладкие напитки.` : simpleDietText],
        rec: ["Скрининг", isExtended ? "АД, HbA1c, липиды, ТТГ и проверка храпа/апноэ сна." : simpleRecText]
      });
    } else {
      if (badge) { badge.className = "status-pill status-obese"; badge.textContent = "Ожирение III степени"; }
      setTxt("bmiSummary", "ИМТ ≥ 40.0 — требуется наблюдение врачей.");
      setAlert(true, true, `ИМТ ${r} · III степень`, "К врачу — без самолечения", "При боли в груди, одышке в покое, отёках или скачках давления — срочно к врачу.");
      setTxt("verdictText", "Онлайн-калькулятор не заменяет врача: при тяжёлых симптомах обращайся за экстренной/очной помощью.");
      fillPlan({
        badge: `ИМТ ${r} · III степень`, title: "Клинический контроль и безопасная база", focus: "Медконтроль",
        lead: "Простые шаги без вреда здоровью + очное ведение у терапевта/эндокринолога." + ageNote,
        gym: ["ЛФК с врачом", "Короткие подходы без ударной нагрузки на колени и спину."],
        cardio: ["Вода и шаг", "Только комфортная ходьба или бассейн по разрешению врача."],
        diet: ["Без жёстких диет", isExtended
          ? `Ориентир ~${Math.round(targetCal)} ккал и ${pMin}–${pMax} г белка — убери жидкий сахар и фастфуд, добавь овощи и воду.`
          : "Убери жидкий сахар и фастфуд, добавь овощи и воду; цифры согласуй с врачом."],
        rec: ["Когда срочно к врачу", "Боль/давление за грудиной, одышка в покое, отёки ног, обмороки или давление ≥180/120 — срочно вызывай помощь."]
      });
    }
  }

  onModeUpdate = update;

  recalcBtn?.addEventListener("click", () => {
    update();
    if (actionPlanSection?.scrollIntoView) {
      actionPlanSection.classList.remove("plan-pulse");
      void actionPlanSection.offsetWidth;
      actionPlanSection.classList.add("plan-pulse");
      actionPlanSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  });

  setMode("simple");
}

const habitChecks = document.querySelectorAll(".habit-check");
function updateHabits() {
  if (!habitChecks.length) return;
  const done = [...habitChecks].filter((c) => c.checked).length;
  setTxt("habitProgressText", `${done} из ${habitChecks.length} выполнено`);
  const bar = document.getElementById("habitProgressBar");
  if (bar) bar.style.width = `${(done / habitChecks.length) * 100}%`;
}
habitChecks.forEach((c) => c.addEventListener("change", updateHabits));
updateHabits();

const navLinks = document.querySelectorAll(".top-nav .nav-link");
navLinks.forEach((link) => link.addEventListener("click", () => {
  navLinks.forEach((l) => l.classList.remove("active"));
  link.classList.add("active");
}));
