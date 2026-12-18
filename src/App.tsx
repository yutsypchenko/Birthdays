import { FormEvent, useEffect, useMemo, useState } from "react";
import { onValue, push, ref, remove, update } from "firebase/database";
import { database } from "./firebase";

type Birthday = { id: string; name: string; date: string; note?: string };
const key = "birthday-reminder-items";
const today = new Date();
const dateKey = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
function daysUntil(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const next = new Date(today.getFullYear(), month - 1, day);
  next.setHours(0, 0, 0, 0);
  if (dateKey(next) < dateKey(today)) next.setFullYear(next.getFullYear() + 1);
  return Math.round((dateKey(next) - dateKey(today)) / 86400000);
}
function formatDate(value: string) {
  return new Date(value + "T12:00:00").toLocaleDateString("uk-UA", { day: "numeric", month: "long" });
}
function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join("");
}

export default function App() {
  const [items, setItems] = useState<Birthday[]>([]);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [testResult, setTestResult] = useState("");

  useEffect(() => {
    if (!database) {
      try { setItems(JSON.parse(localStorage.getItem(key) || "[]")); } catch { setItems([]); }
      return;
    }
    return onValue(ref(database, "birthdays"), snapshot => {
      const value = snapshot.val() || {};
      setItems(Object.entries(value).map(([id, item]) => ({ id, ...(item as Omit<Birthday, "id">) })));
    }, () => setError("Не вдалося завантажити дані з Firebase."));
  }, []);

  const sorted = useMemo(() => items
    .filter(item => item.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => daysUntil(a.date) - daysUntil(b.date)), [items, query]);

  async function persist(next: Birthday[]) {
    if (database) return;
    setItems(next);
    localStorage.setItem(key, JSON.stringify(next));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!name.trim() || !date) return;
    const record = { name: name.trim(), date, note: note.trim() };
    try {
      if (database) {
        if (editing) await update(ref(database, `birthdays/${editing}`), record);
        else await push(ref(database, "birthdays"), record);
      } else {
        const next = editing
          ? items.map(item => item.id === editing ? { ...item, ...record } : item)
          : [...items, { id: crypto.randomUUID(), ...record }];
        await persist(next);
      }
      setName(""); setDate(""); setNote(""); setEditing(null);
    } catch { setError("Не вдалося зберегти запис. Перевірте налаштування Firebase."); }
  }

  async function sendTestMessage() {\n    setTestingTelegram(true);\n    setTestResult("");\n    try {\n      const response = await fetch("/api/telegram/test", { method: "POST" });\n      const result = await response.json();\n      if (!response.ok) throw new Error(result.error || "Не вдалося надіслати повідомлення.");\n      setTestResult("Тестове повідомлення успішно надіслано в Telegram.");\n    } catch (error) {\n      setTestResult(error instanceof Error ? error.message : "Помилка надсилання. Перевірте налаштування Telegram.");\n    } finally {\n      setTestingTelegram(false);\n    }\n  }\n\n  function edit(item: Birthday) {
    setEditing(item.id); setName(item.name); setDate(item.date); setNote(item.note || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function deleteItem(id: string) {
    if (!window.confirm("Видалити цей день народження?")) return;
    try {
      if (database) await remove(ref(database, `birthdays/${id}`));
      else await persist(items.filter(item => item.id !== id));
    } catch { setError("Не вдалося видалити запис."); }
  }

  const nextBirthday = sorted[0];
  return <main className="shell">
    <header className="topbar"><a className="brand" href="#"><span className="brand-mark">✳</span> birthday<span>note</span></a><span className="top-caption">Теплі дати. Важливі люди.</span></header>
    <section className="hero">
      <div className="hero-copy"><span className="eyebrow">ВАШ ОСОБИСТИЙ КАЛЕНДАР</span><h1>Не забудь<br /><em>привітати.</em></h1><p>Зберігай дні народження близьких, а ми нагадаємо про них у потрібний момент.</p></div>
      <div className="hero-art" aria-hidden="true"><div className="sun">✦</div><div className="cake"><div className="candle">│<i>✦</i></div><div className="icing"></div><div className="cake-body"><b>♥</b></div><div className="plate"></div></div><span className="art-note">make a wish</span></div>
    </section>
    <section className="stats">
      <div><span className="stat-icon">♡</span><div><strong>{items.length}</strong><small>особливих дат</small></div></div>
      <div><span className="stat-icon">✧</span><div><strong>{items.filter(x => daysUntil(x.date) <= 30).length}</strong><small>протягом 30 днів</small></div></div>
      <div className="next-stat"><span className="stat-icon">◷</span><div><strong>{nextBirthday ? (daysUntil(nextBirthday.date) === 0 ? "Сьогодні!" : `Через ${daysUntil(nextBirthday.date)} дн.`) : "—"}</strong><small>найближчий день</small></div></div>
    </section>
    <section className="content-grid">
      <div className="form-card">
        <div className="section-heading"><div><span className="eyebrow">НЕХАЙ УСЕ БУДЕ ПІД КОНТРОЛЕМ</span><h2>{editing ? "Змінити запис" : "Додати дату"}</h2></div><span className="heading-spark">✳</span></div>
        <form onSubmit={submit}>
          <label>Ім'я людини<input value={name} onChange={e => setName(e.target.value)} placeholder="Наприклад, Олена" required maxLength={70} /></label>
          <label>Дата народження<input type="date" value={date} onChange={e => setDate(e.target.value)} required /></label>
          <label>Нотатка <span className="optional">(необов'язково)</span><textarea value={note} onChange={e => setNote(e.target.value)} placeholder="Ідея подарунка, побажання..." rows={3} maxLength={240} /></label>
          <button className="primary-btn" type="submit">{editing ? "Зберегти зміни" : "＋ Додати до календаря"}</button>\n          <button className="telegram-test-btn" type="button" onClick={sendTestMessage} disabled={testingTelegram}>{testingTelegram ? "Надсилаємо..." : "➤ Надіслати тест у Telegram"}</button>\n          {testResult && <p className={testResult.startsWith("Тестове") ? "test-result success" : "test-result"} role="status">{testResult}</p>}
          {editing && <button className="cancel-btn" type="button" onClick={() => { setEditing(null); setName(""); setDate(""); setNote(""); }}>Скасувати</button>}
        </form>
        {error && <p className="error">{error}</p>}
      </div>
      <div className="list-panel">
        <div className="list-heading"><div><span className="eyebrow">ВАШЕ КОЛО ЛЮДЕЙ</span><h2>Дні народження <span>✦</span></h2></div><span className="count-pill">{items.length}</span></div>
        <div className="search-wrap"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Знайти людину..." /></div>
        {sorted.length === 0 ? <div className="empty"><div>♡</div><strong>{items.length ? "Нікого не знайдено" : "Тут буде ваше коло"}</strong><p>{items.length ? "Спробуйте інше ім'я." : "Додайте першу важливу дату — і більше не пропускайте привітання."}</p></div> :
          <div className="birthday-list">{sorted.map(item => <article className="birthday-item" key={item.id}>
            <div className="avatar">{initials(item.name)}</div><div className="person-info"><strong>{item.name}</strong><span>{formatDate(item.date)}{item.note ? ` · ${item.note}` : ""}</span></div>
            <div className="days">{daysUntil(item.date) === 0 ? <b>Сьогодні 🎉</b> : <><b>{daysUntil(item.date)}</b><small>днів</small></>}</div>
            <div className="item-actions"><button title="Редагувати" onClick={() => edit(item)}>✎</button><button title="Видалити" onClick={() => deleteItem(item.id)}>×</button></div>
          </article>)}</div>}
      </div>
    </section>
    <footer><span>✳ birthday note</span><span>Зберігай дати. Даруй увагу.</span></footer>
  </main>;
}