import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const today = dateKey(new Date());
const currentMonth = today.slice(0, 7);
const monthDate = value => new Date(`${value}-01T12:00:00`);
const dateParts = value => {
  const date = new Date(`${value}T12:00:00`);
  return {
    day: String(date.getDate()).padStart(2, "0"),
    weekday: date.toLocaleDateString("en-US", { weekday: "short" }),
  };
};

async function request(path, key, method = "GET", body) {
  const response = await fetch(`${API}/api/daily-habit-tracker${path}`, {
    method,
    headers: { "x-key": key, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    const problem = Error(typeof result.detail === "string" ? result.detail : "Could not save your changes. Please try again.");
    problem.status = response.status;
    throw problem;
  }
  return response;
}

function SkeletonBlock({ className = "" }) {
  return <span className={`skeleton-block ${className}`} aria-hidden="true" />;
}

function TrackerSkeleton() {
  return <section className="workspace skeleton-workspace" aria-label="Loading selected month" aria-busy="true">
    <div className="tracker-column">
      <div className="tracker-toolbar">
        <div><SkeletonBlock className="skeleton-eyebrow" /><SkeletonBlock className="skeleton-section-title" /></div>
        <SkeletonBlock className="skeleton-add-control" />
      </div>
      <div className="table-frame skeleton-frame">
        <div className="skeleton-grid">
          <div className="skeleton-grid-header">
            <SkeletonBlock className="skeleton-date" />
            <SkeletonBlock className="skeleton-moment" />
            <SkeletonBlock className="skeleton-habit" />
            <SkeletonBlock className="skeleton-habit" />
            <SkeletonBlock className="skeleton-habit" />
          </div>
          {Array.from({ length: 8 }, (_, index) => <div className="skeleton-grid-row" key={index}>
            <SkeletonBlock className="skeleton-date" />
            <SkeletonBlock className="skeleton-moment" />
            <SkeletonBlock className="skeleton-check" />
            <SkeletonBlock className="skeleton-check" />
            <SkeletonBlock className="skeleton-check" />
          </div>)}
        </div>
      </div>
    </div>
    <aside className="insights-column">
      <div className="insight-card skeleton-insight">
        <SkeletonBlock className="skeleton-eyebrow" />
        <SkeletonBlock className="skeleton-section-title" />
        <div className="skeleton-metrics"><SkeletonBlock /><SkeletonBlock /></div>
        <SkeletonBlock className="skeleton-chart" />
        <SkeletonBlock className="skeleton-footnote" />
      </div>
      <div className="insight-card skeleton-reflection"><SkeletonBlock /><SkeletonBlock /><SkeletonBlock /></div>
    </aside>
  </section>;
}

function ProductivityChart({ days, habits, month }) {
  const width = 360, height = 218, left = 34, right = 30, top = 22, bottom = 29;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const monthIsCurrent = month === currentMonth;
  const habitIds = new Set(habits.map(habit => habit.id));
  const metrics = days.map((day, index) => {
    const dayIsFuture = month > currentMonth || (monthIsCurrent && day.date > today);
    const completed = day.completed_habit_ids.filter(id => habitIds.has(id)).length;
    return { day: index + 1, completed, percentage: habits.length ? completed / habits.length * 100 : 0, measured: !dayIsFuture };
  });
  const x = index => left + (metrics.length > 1 ? index * plotWidth / (metrics.length - 1) : plotWidth / 2);
  const y = percent => top + plotHeight - percent / 100 * plotHeight;
  const line = metrics.reduce((path, item, index) => {
    if (!item.measured) return path;
    return `${path}${path ? " L" : "M"} ${x(index)} ${y(item.percentage)}`;
  }, "");
  const checked = metrics.filter(item => item.measured).reduce((total, item) => total + item.completed, 0);
  const measuredDays = metrics.filter(item => item.measured).length;
  const completionRate = measuredDays && habits.length
    ? Math.round(checked / (measuredDays * habits.length) * 100)
    : 0;
  const activeDates = metrics.filter(item => item.measured && item.completed > 0).length;

  return <section className="insight-card graph-card">
    <div className="card-heading">
      <div><p className="eyebrow">YOUR MONTH AT A GLANCE</p><h2>Productivity</h2></div>
      <span className="heading-mark" aria-hidden="true">↗</span>
    </div>
    <div className="metric-row">
      <div><strong>{completionRate}<small>%</small></strong><span>completion rate</span></div>
      <div><strong>{activeDates}<small>/{measuredDays}</small></strong><span>days in motion</span></div>
    </div>
    <div className="chart-legend"><span><i className="legend-bar" />Habits checked</span><span><i className="legend-line" />Daily rate</span></div>
    {habits.length && measuredDays ? <svg className="productivity-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Daily habit completions and completion rate for ${month}`}>
      {[0, 50, 100].map(value => <g key={value}>
        <line x1={left} x2={width - right} y1={y(value)} y2={y(value)} className="chart-gridline" />
        <text x={left - 8} y={y(value) + 3} textAnchor="end" className="chart-label">{value}</text>
        <text x={width - right + 8} y={y(value) + 3} className="chart-label">{value}%</text>
      </g>)}
      {metrics.map((item, index) => item.measured && <rect
        key={item.day}
        x={x(index) - Math.max(2, Math.min(6, plotWidth / metrics.length / 2))}
        y={y(item.completed / habits.length * 100)}
        width={Math.max(3, Math.min(9, plotWidth / metrics.length * 0.6))}
        height={plotHeight * item.completed / habits.length}
        rx="2"
        className="chart-bar"
      />)}
      {line && <path d={line} className="chart-line" />}
      {metrics.map((item, index) => item.measured && (item.day === 1 || item.day % 5 === 0 || item.day === metrics.length) &&
        <text key={item.day} x={x(index)} y={height - 6} textAnchor="middle" className="chart-label">{item.day}</text>)}
    </svg> : <div className="chart-empty">{habits.length ? "Your chart will fill in as the month unfolds." : "Add a habit to start measuring your progress."}</div>}
    <div className="graph-footnote">{checked} habits completed across {measuredDays} {measuredDays === 1 ? "day" : "days"}</div>
    <div className="graph-divider" />
    <div className="graph-summary"><span>Habits to build</span><strong>{habits.length}</strong></div>
  </section>;
}

function App() {
  const [key, setKey] = useState(() => localStorage.getItem("daily-habit-tracker-key") || "");
  const [sessionKey, setSessionKey] = useState(() => localStorage.getItem("daily-habit-tracker-key") || "");
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(localStorage.getItem("daily-habit-tracker-key")));
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("daily-habit-tracker-key")));
  const [loadVersion, setLoadVersion] = useState(0);
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [habitName, setHabitName] = useState("");
  const [momentDrafts, setMomentDrafts] = useState({});
  const [habitMenu, setHabitMenu] = useState(null);
  const habitMenuRef = useRef(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("daily-habit-theme") || "dark");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("daily-habit-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.title = `Daily Habit Tracker · ${monthDate(month).toLocaleDateString("en-US", { month: "long", year: "numeric" })}`;
  }, [month]);

  useEffect(() => {
    if (!sessionKey) {
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setData(null);
    setError("");
    request(`/month/${month}`, sessionKey)
      .then(response => response.json())
      .then(result => {
        if (!cancelled) {
          setData(result);
          setIsAuthenticated(true);
          localStorage.setItem("daily-habit-tracker-key", sessionKey);
          setMomentDrafts({});
        }
      })
      .catch(problem => {
        if (!cancelled) {
          setError(problem.message);
          if (problem.status === 401) {
            setIsAuthenticated(false);
            localStorage.removeItem("daily-habit-tracker-key");
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [sessionKey, month, loadVersion]);

  useEffect(() => {
    if (!habitMenu) return undefined;
    habitMenuRef.current?.querySelector("button")?.focus();
    function dismissOutside(event) {
      if (habitMenuRef.current && !habitMenuRef.current.contains(event.target)) setHabitMenu(null);
    }
    function dismissOnEscape(event) {
      if (event.key === "Escape") setHabitMenu(null);
    }
    document.addEventListener("mousedown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("mousedown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [habitMenu]);

  async function reload() {
    const response = await request(`/month/${month}`, sessionKey);
    setData(await response.json());
    setMomentDrafts({});
    setError("");
  }

  async function save(path, method, body) {
    setBusy(true);
    setError("");
    try {
      await request(path, sessionKey, method, body);
      await reload();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  function shiftMonth(delta) {
    const date = monthDate(month);
    date.setMonth(date.getMonth() + delta);
    changeMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`);
  }

  function changeMonth(nextMonth) {
    if (nextMonth === month) return;
    setLoading(true);
    setData(null);
    setError("");
    setMonth(nextMonth);
  }

  function retryMonthLoad() {
    setLoading(true);
    setError("");
    setLoadVersion(version => version + 1);
  }

  function connect(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    setSessionKey(key);
    setLoadVersion(version => version + 1);
  }

  async function addHabit(event) {
    event.preventDefault();
    const name = habitName.trim();
    if (!name) return;
    await save("/habits", "POST", { name });
    setHabitName("");
  }

  function renameHabit(habit) {
    const name = window.prompt("Rename this habit", habit.name);
    if (name === null || !name.trim() || name.trim() === habit.name) return;
    void save(`/habits/${habit.id}`, "PUT", { name: name.trim() });
  }

  function archiveHabit(habit) {
    if (window.confirm(`Delete "${habit.name}"? Past check-ins are kept.`)) {
      void save(`/habits/${habit.id}`, "DELETE");
    }
  }

  function openHabitMenu(event, habit) {
    event.preventDefault();
    setHabitMenu({
      habit,
      x: Math.max(8, Math.min(event.clientX, window.innerWidth - 188)),
      y: Math.max(8, Math.min(event.clientY, window.innerHeight - 104)),
    });
  }

  const days = data?.days || [];
  const habits = data?.habits || [];
  const title = monthDate(month).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const totalChecked = useMemo(() => days.reduce((total, day) => total + day.completed_habit_ids.filter(id => habits.some(habit => habit.id === id)).length, 0), [days, habits]);

  if (!isAuthenticated && !loading) return <main className="login-page">
    <form className="login-card" onSubmit={connect}>
      <div className="brand-symbol" aria-hidden="true">✳</div>
      <p className="eyebrow">A LITTLE BETTER, EVERY DAY</p>
      <h1>Daily Habit Tracker</h1>
      <p className="login-copy">Your routines, reflections, and progress — all in one place.</p>
      <label htmlFor="app-password">App password</label>
      <input id="app-password" type="password" value={key} onChange={event => setKey(event.target.value)} placeholder="Enter your app password" required />
      {error && <p className="error-message" role="alert">{error}</p>}
      <button className="primary-button" disabled={!key.trim()}>Open your tracker <span aria-hidden="true">→</span></button>
      <p className="login-note">Uses the shared password configured for your private dashboard.</p>
    </form>
  </main>;

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="/" aria-label="Daily Habit Tracker home">
        <span className="brand-symbol" aria-hidden="true">✳</span>
        <span><strong>Daymark</strong><small>DAILY HABIT TRACKER</small></span>
      </a>
      <div className="topbar-actions">
        <div className="month-picker" aria-label="Choose month">
          <button type="button" className="month-arrow" onClick={() => shiftMonth(-1)} aria-label="Previous month" disabled={busy || loading}>‹</button>
          <strong>{title}</strong>
          <button type="button" className="month-arrow" onClick={() => shiftMonth(1)} aria-label="Next month" disabled={busy || loading}>›</button>
          <button type="button" className="today-button" onClick={() => changeMonth(currentMonth)} disabled={busy || loading}>Today</button>
        </div>
        <button type="button" className="theme-toggle" onClick={() => setTheme(value => value === "dark" ? "light" : "dark")} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
          <span aria-hidden="true">{theme === "dark" ? "☼" : "◐"}</span>
        </button>
      </div>
    </header>

    <section className="welcome-row">
      <div>
        <p className="eyebrow">YOUR PERSONAL RHYTHM</p>
        <h1>Show up for yourself.</h1>
        <p className="welcome-copy">Small steps add up. Keep track of what matters to you.</p>
      </div>
      <div className="month-total">{loading
        ? <SkeletonBlock className="skeleton-count" />
        : <><strong>{totalChecked}</strong><span>check-ins<br />this month</span></>}</div>
    </section>

    {error && <div className="status-banner" role="alert">{error}</div>}

    {loading ? <TrackerSkeleton /> : data ? <section className="workspace">
      <div className="tracker-column">
        <div className="tracker-toolbar">
          <div><p className="eyebrow">YOUR MONTHLY LOG</p><h2>Daily check-ins</h2></div>
          <form className="add-habit-form" onSubmit={addHabit}>
            <input aria-label="New habit name" maxLength="60" placeholder="Add a habit..." value={habitName} onChange={event => setHabitName(event.target.value)} />
            <button type="submit" disabled={busy || !habitName.trim()}><span aria-hidden="true">＋</span> Add habit</button>
          </form>
        </div>
        <div className="table-frame">
          <table className="habit-table">
            <colgroup>
              <col className="date-column" />
              <col className="moment-column" />
              {habits.map(habit => <col className="habit-column" key={habit.id} />)}
            </colgroup>
            <thead><tr>
              <th className="date-header" scope="col">DATE</th>
              <th className="moment-header" scope="col">MEMORABLE MOMENT</th>
              {habits.map(habit => <th
                className="habit-header"
                scope="col"
                key={habit.id}
                tabIndex={0}
                aria-label={`${habit.name}. Right-click or press Shift+F10 for options.`}
                onContextMenu={event => openHabitMenu(event, habit)}
                onKeyDown={event => {
                  if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) openHabitMenu(event, habit);
                }}
              >
                <span title={habit.name}>{habit.name}</span>
              </th>)}
            </tr></thead>
            <tbody>{days.map(day => {
              const isToday = day.date === today;
              const moment = momentDrafts[day.date] ?? day.memorable_moment;
              const dayLabel = dateParts(day.date);
              return <tr key={day.date} className={isToday ? "today-row" : ""}>
                <td className="date-cell"><strong>{dayLabel.day}</strong><span>{dayLabel.weekday}</span>{isToday && <i aria-label="Today" />}</td>
                <td className="moment-cell">
                  <input
                    aria-label={`Memorable moment for ${day.date}`}
                    maxLength="240"
                    placeholder="A highlight from today..."
                    value={moment}
                    disabled={busy}
                    onChange={event => setMomentDrafts(current => ({ ...current, [day.date]: event.target.value }))}
                    onBlur={event => {
                      if (event.target.value.trim() !== day.memorable_moment) {
                        void save("/moment", "PUT", { date: day.date, moment: event.target.value });
                      }
                    }}
                  />
                </td>
                {habits.map(habit => <td className="check-cell" key={habit.id}>
                  <input
                    type="checkbox"
                    aria-label={`${habit.name} completed on ${day.date}`}
                    checked={day.completed_habit_ids.includes(habit.id)}
                    disabled={busy}
                    onChange={event => void save("/completion", "PUT", { date: day.date, habit_id: habit.id, done: event.target.checked })}
                  />
                </td>)}
              </tr>;
            })}</tbody>
          </table>
          {habitMenu && <div
            className="habit-context-menu"
            ref={habitMenuRef}
            role="menu"
            aria-label={`${habitMenu.habit.name} options`}
            style={{ left: habitMenu.x, top: habitMenu.y }}
            onContextMenu={event => event.preventDefault()}
          >
            <button type="button" role="menuitem" disabled={busy} onClick={() => {
              const habit = habitMenu.habit;
              setHabitMenu(null);
              renameHabit(habit);
            }}>Edit habit</button>
            <button type="button" role="menuitem" className="delete-habit-action" disabled={busy} onClick={() => {
              const habit = habitMenu.habit;
              setHabitMenu(null);
              archiveHabit(habit);
            }}>Delete habit</button>
          </div>}
          {!habits.length && <div className="empty-habits"><span aria-hidden="true">✳</span><strong>Start with one small habit</strong><p>Add your first habit above and check in as you go.</p></div>}
        </div>
        <p className="table-note"><span className="today-dot" /> Today <span>·</span> Check a box when you complete a habit. Changes save automatically.</p>
      </div>

      <aside className="insights-column" aria-label="Monthly productivity">
        <ProductivityChart days={days} habits={habits} month={month} />
        <section className="insight-card reflection-card">
          <span className="reflection-mark" aria-hidden="true">“</span>
          <p>Progress isn’t always loud. Sometimes it’s just showing up again.</p>
          <span className="reflection-caption">A NOTE TO YOURSELF</span>
        </section>
      </aside>
    </section> : <section className="workspace">
      <div className="load-error-card" role="status">
        <strong>We couldn’t load {title}.</strong>
        <span>{error || "Check your connection and try again."}</span>
        <button type="button" className="primary-button" onClick={retryMonthLoad}>Try again</button>
      </div>
    </section>}
    <footer className="app-footer">One day at a time. You’re building something good.</footer>
  </main>;
}

createRoot(document.getElementById("root")).render(<App />);
