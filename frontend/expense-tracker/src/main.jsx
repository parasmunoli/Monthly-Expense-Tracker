import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const COLORS = ["#72e0b0", "#9c8cff", "#f7b267", "#63b3ed", "#f08080", "#f2d16b"];
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const inr = value => "₹" + Math.round(value || 0).toLocaleString("en-IN");
const compactInr = value => "₹" + new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value || 0);
const sum = entries => entries.reduce((total, entry) => total + Number(entry.amount || 0), 0);
const newEntry = () => ({ date: today(), type: "expense", category: "", mode: "", amount: "", note: "", need: "Need" });
const prettyDate = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";

function SkeletonBlock({ className = "" }) {
  return <span className={`expense-skeleton-block ${className}`} aria-hidden="true" />;
}

function ExpenseDashboardSkeleton() {
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand" aria-hidden="true"><div className="brand-mark">M</div><div><strong>My Money</strong><span>PERSONAL FINANCE</span></div></div>
      <p className="nav-caption">WORKSPACE</p>
      <div className="side-nav">
        {[0, 1, 2].map(item => <div className="nav-item skeleton-nav-item" key={item}>
          <SkeletonBlock className="skeleton-nav-number" />
          <SkeletonBlock className="skeleton-nav-label" />
        </div>)}
      </div>
      <div className="sidebar-bottom"><SkeletonBlock className="skeleton-status-dot" /><SkeletonBlock className="skeleton-sidebar-note" /></div>
    </aside>
    <main className="main-content">
      <header className="topbar">
        <div className="mobile-brand"><div className="brand-mark">M</div><strong>My Money</strong></div>
        <div className="topbar-controls">
          <div className="month-picker"><span>PERIOD</span><SkeletonBlock className="skeleton-period" /></div>
          <SkeletonBlock className="skeleton-theme-toggle" />
        </div>
      </header>
      <div className="page-content expense-loading-content" aria-label="Loading finance dashboard" aria-busy="true">
        <div className="page-heading">
          <div><SkeletonBlock className="skeleton-eyebrow" /><SkeletonBlock className="skeleton-page-title" /><SkeletonBlock className="skeleton-description" /></div>
          <SkeletonBlock className="skeleton-action" />
        </div>
        <section className="summary-grid">
          {[0, 1, 2].map(item => <article className="summary-card skeleton-summary-card" key={item}>
            <SkeletonBlock className="skeleton-summary-label" />
            <SkeletonBlock className="skeleton-summary-value" />
            <SkeletonBlock className="skeleton-summary-foot" />
          </article>)}
        </section>
        <section className="panel trend-panel skeleton-trend-panel">
          <div className="panel-heading"><SkeletonBlock className="skeleton-panel-title" /><SkeletonBlock className="skeleton-legend" /></div>
          <SkeletonBlock className="skeleton-trend-chart" />
        </section>
        <div className="analysis-grid">
          {[0, 1].map(item => <section className="panel skeleton-analysis-panel" key={item}>
            <SkeletonBlock className="skeleton-panel-title" />
            <SkeletonBlock className="skeleton-analysis-content" />
            <SkeletonBlock className="skeleton-analysis-foot" />
          </section>)}
        </div>
      </div>
    </main>
  </div>;
}

function TrendChart({ data }) {
  const width = 680, height = 248, left = 58, right = 14, top = 16, bottom = 34;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const max = Math.max(1, ...data.flatMap(item => [item.income, item.expense]));
  const x = index => left + index * plotWidth / Math.max(1, data.length - 1);
  const y = value => top + plotHeight - value / max * plotHeight;
  const path = key => data.map((item, index) => `${index ? "L" : "M"} ${x(index)} ${y(item[key])}`).join(" ");
  const hasData = data.some(item => item.income || item.expense);

  return <div className="chart-wrap">
    {hasData ? <svg className="trend-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Monthly income and expense trend">
      {[0, 0.5, 1].map(tick => {
        const value = max * tick, lineY = y(value);
        return <g key={tick}>
          <line x1={left} x2={width - right} y1={lineY} y2={lineY} className="chart-gridline" />
          <text x={left - 10} y={lineY + 4} textAnchor="end" className="chart-label">{compactInr(value)}</text>
        </g>;
      })}
      {data.map((item, index) => <text key={item.label} x={x(index)} y={height - 8} textAnchor="middle" className="chart-label">{item.label}</text>)}
      <path d={path("income")} className="chart-line income-line" />
      <path d={path("expense")} className="chart-line expense-line" />
      {data.map((item, index) => <g key={item.label}>
        <circle cx={x(index)} cy={y(item.income)} r="3" className="chart-dot income-dot" />
        <circle cx={x(index)} cy={y(item.expense)} r="3" className="chart-dot expense-dot" />
      </g>)}
    </svg> : <div className="empty-chart">Add entries to see your monthly trend.</div>}
  </div>;
}

function TabIcon({ tab }) {
  if (tab === "Transactions") return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10M7 12h10M7 17h6" /><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /></svg>;
  if (tab === "Manage") return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.42 1.42-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1 1.56V19.6h-2v-.08a1.7 1.7 0 0 0-1-1.56 1.7 1.7 0 0 0-1.88.34l-.06.06-1.42-1.42.06-.06A1.7 1.7 0 0 0 9.4 15a1.7 1.7 0 0 0-1.56-1H7.7v-2h.14a1.7 1.7 0 0 0 1.56-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06L10.42 7l.06.06a1.7 1.7 0 0 0 1.88.34 1.7 1.7 0 0 0 1-1.56V5.7h2v.14a1.7 1.7 0 0 0 1 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06 1.42 1.42-.06.06a1.7 1.7 0 0 0-.34 1.88 1.7 1.7 0 0 0 1.56 1h.08v2h-.08A1.7 1.7 0 0 0 19.4 15Z" /></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10m6 10V4m6 16v-7m4 7H2" /></svg>;
}

function CategoryDonut({ categories, total }) {
  const circumference = 2 * Math.PI * 42;
  const segments = categories.filter(item => item.spent > 0);
  let offset = 0;

  return <div className="donut-layout">
    <div className="donut-graphic">
      {segments.length ? <svg viewBox="0 0 108 108" role="img" aria-label="Expense breakdown by category">
        <circle cx="54" cy="54" r="42" className="donut-track" />
        {segments.map((item, index) => {
          const length = item.spent / total * circumference;
          const circle = <circle key={item.name} cx="54" cy="54" r="42" className="donut-segment"
            stroke={COLORS[index % COLORS.length]} strokeDasharray={`${length} ${circumference - length}`}
            strokeDashoffset={-offset} />;
          offset += length;
          return circle;
        })}
        <text x="54" y="51" textAnchor="middle" className="donut-total">{compactInr(total)}</text>
        <text x="54" y="65" textAnchor="middle" className="donut-caption">spent</text>
      </svg> : <div className="donut-empty">No expenses yet</div>}
    </div>
    <div className="donut-legend">
      {segments.slice(0, 6).map((item, index) => <div className="legend-row" key={item.name}>
        <span className="legend-name"><i style={{ background: COLORS[index % COLORS.length] }} />{item.name}</span>
        <strong>{inr(item.spent)}</strong>
      </div>)}
      {!segments.length && <p className="muted">Your category breakdown will appear here.</p>}
    </div>
  </div>;
}

function MonthPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [displayYear, setDisplayYear] = useState(Number(value.slice(0, 4)));
  const pickerRef = useRef(null);
  const [year, month] = value.split("-").map(Number);
  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString("en-IN", { month: "short" });

  useEffect(() => {
    setDisplayYear(year);
  }, [year]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event) {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) setOpen(false);
    }
    function handleEscape(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  function shiftMonth(delta) {
    const date = new Date(year, month - 1 + delta, 1);
    onChange(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`);
  }

  function chooseMonth(index) {
    onChange(`${displayYear}-${String(index + 1).padStart(2, "0")}`);
    setOpen(false);
  }

  function goToCurrentMonth() {
    const current = today().slice(0, 7);
    onChange(current);
    setDisplayYear(Number(current.slice(0, 4)));
    setOpen(false);
  }

  return <div className="month-picker" ref={pickerRef}>
    <span>PERIOD</span>
    <div className="month-picker-control">
      <button type="button" className="month-arrow" onClick={() => shiftMonth(-1)} aria-label="Previous month">‹</button>
      <button type="button" className="month-current" onClick={() => setOpen(current => !current)} aria-haspopup="dialog" aria-expanded={open}>
        <strong>{monthLabel}</strong>
        <small>{year}</small>
      </button>
      <button type="button" className="month-arrow" onClick={() => shiftMonth(1)} aria-label="Next month">›</button>
    </div>
    {open && <div className="month-popover" role="dialog" aria-label="Choose month">
      <div className="month-year-nav">
        <button type="button" onClick={() => setDisplayYear(current => current - 1)} aria-label="Previous year">‹</button>
        <strong>{displayYear}</strong>
        <button type="button" onClick={() => setDisplayYear(current => current + 1)} aria-label="Next year">›</button>
      </div>
      <div className="month-grid">
        {MONTHS.map((label, index) => <button
          type="button"
          key={label}
          className={displayYear === year && index + 1 === month ? "active" : ""}
          onClick={() => chooseMonth(index)}
        >{label}</button>)}
      </div>
      <button type="button" className="month-today" onClick={goToCurrentMonth}>Go to current month</button>
    </div>}
  </div>;
}

function App() {
  const [key, setKey] = useState(() => localStorage.getItem("key") || "");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("key")));
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState("Overview");
  const [ym, setYm] = useState(today().slice(0, 7));
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "dark");
  const [entry, setEntry] = useState(newEntry);
  const [query, setQuery] = useState("");
  const [entryFilter, setEntryFilter] = useState("all");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    document.title = `${tab} | My Money`;
  }, [tab]);

  async function call(path, method = "GET", body) {
    const response = await fetch(`${API}/api/monthly-expense-tracker/${path}`, {
      method,
      headers: { "x-key": key, "content-type": "application/json" },
      body: body && JSON.stringify(body)
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw Error(typeof result.detail === "string" ? result.detail : "Check the values and try again");
    }
    return response;
  }

  async function load(year = Number(ym.slice(0, 4)), showSkeleton = true) {
    if (showSkeleton) setLoading(true);
    try {
      const result = await call(`data?year=${year}`);
      setData(await result.json());
      localStorage.setItem("key", key);
      setMsg("");
    } finally {
      if (showSkeleton) setLoading(false);
    }
  }

  function changeMonth(nextYm) {
    const nextYear = Number(nextYm.slice(0, 4));
    const selectedYear = Number(ym.slice(0, 4));
    setYm(nextYm);
    if (data && nextYear !== selectedYear) {
      setMsg("Loading selected year…");
      load(nextYear).catch(error => setMsg(error.message));
    }
  }

  async function act(...args) {
    setMsg("Saving…");
    try {
      await call(...args);
      await load(undefined, false);
      return true;
    } catch (error) {
      setMsg(error.message);
      return false;
    }
  }

  function open() {
    setMsg("Connecting… the free server can take a minute to wake");
    load().catch(error => setMsg(error.message));
  }

  useEffect(() => {
    if (key) open();
  }, []);

  if (!data && !loading) return <form className="login-card" onSubmit={event => { event.preventDefault(); open(); }}>
    <div className="brand-mark">M</div>
    <p className="eyebrow">YOUR PERSONAL FINANCE SPACE</p>
    <h1>My Money</h1>
    <p className="muted">A clearer view of your everyday finances.</p>
    <label htmlFor="app-password">Password</label>
    <input id="app-password" type="password" placeholder="Enter your password" value={key} onChange={event => setKey(event.target.value)} required />
    <button className="primary-button">Open dashboard</button>
    <p className="status-message" role="status">{msg}</p>
  </form>;

  if (loading) return <ExpenseDashboardSkeleton />;

  const itemsOf = kind => data.items.filter(item => item.kind === kind);
  const [year, month] = ym.split("-").map(Number);
  const yearEntries = data.entries.filter(item => item.date.startsWith(`${year}-`));
  const rows = data.entries.filter(item => item.date.startsWith(ym));
  const expenses = rows.filter(item => item.type === "expense");
  const incomeEntries = rows.filter(item => item.type === "income");
  const expenseTotal = sum(expenses);
  const incomeTotal = sum(incomeEntries);
  const net = incomeTotal - expenseTotal;
  const savingsRate = incomeTotal ? Math.round(net / incomeTotal * 100) : 0;
  const categoryNames = [...new Set([...itemsOf("category").map(item => item.name), ...expenses.map(item => item.category)])].filter(Boolean);
  const categories = categoryNames.map(name => ({
    name,
    spent: sum(expenses.filter(item => item.category === name)),
    budget: itemsOf("category").find(item => item.name === name)?.amount || 0
  })).filter(item => item.spent || item.budget).sort((a, b) => b.spent - a.spent);
  const paymentModes = [...new Set(expenses.map(item => item.mode).filter(Boolean))]
    .map(name => ({ name, amount: sum(expenses.filter(item => item.mode === name)) }))
    .sort((a, b) => b.amount - a.amount);
  const monthly = MONTHS.map((label, index) => {
    const monthEntries = yearEntries.filter(item => Number(item.date.slice(5, 7)) === index + 1);
    return {
      label,
      income: sum(monthEntries.filter(item => item.type === "income")),
      expense: sum(monthEntries.filter(item => item.type === "expense"))
    };
  });
  const needs = sum(expenses.filter(item => item.need === "Need"));
  const wants = sum(expenses.filter(item => item.need === "Want"));
  const maxCategorySpend = Math.max(1, ...categories.map(item => item.spent));
  const monthLabel = new Date(`${ym}-01T12:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  function setEntryField(field, value) {
    setEntry(current => ({ ...current, [field]: value }));
  }

  async function submitEntry(event) {
    event.preventDefault();
    const body = {
      ...entry,
      category: entry.category.trim(),
      mode: entry.mode || "",
      note: entry.note.trim(),
      need: entry.type === "expense" ? entry.need : "",
      amount: Number(entry.amount)
    };
    const id = body.id;
    delete body.id;
    if (await act(id ? `entries/${id}` : "entries", id ? "PUT" : "POST", body)) setEntry(newEntry());
  }

  const payFixed = item => act("entries", "POST", {
    ...newEntry(),
    date: ym === today().slice(0, 7) ? today() : `${ym}-01`,
    category: item.name,
    amount: item.amount,
    fixed_id: item.id,
    note: "Fixed spend"
  });

  async function download(exportMonth) {
    try {
      const response = await call(`export?year=${year}&month=${exportMonth}`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `money-${exportMonth ? ym : year}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setMsg(error.message);
    }
  }

  function manage(kind, title, hint) {
    const items = itemsOf(kind);
    return <section className="panel manage-panel" key={kind}>
      <div className="panel-heading manage-panel-heading">
        <div><p className="eyebrow">SETUP</p><h2>{title}</h2></div>
        <span className="count-pill">{items.length}</span>
      </div>
      <form className={`manage-form${hint ? " has-amount" : ""}`} onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        if (await act("items", "POST", { kind, name: form.elements.name.value.trim(), amount: Number(form.elements.amount?.value || 0) })) form.reset();
      }}>
        <input name="name" placeholder={kind === "category" ? "e.g. Groceries" : kind === "fixed" ? "e.g. Rent" : "e.g. UPI"} aria-label={`${title} name`} required />
        {hint && <input name="amount" type="number" min="0" step="0.01" placeholder={hint} aria-label={hint} />}
        <button className="manage-add-button" aria-label={`Add ${title.toLowerCase().slice(0, -1)}`}>＋</button>
      </form>
      <div className="manage-list">
        {items.map(item => <div className="manage-row" key={item.id}>
          <span className="manage-item-name" title={item.name}>{item.name}</span>
          {hint && <div className="manage-amount">
            <small>₹</small>
            <input type="number" min="0" step="0.01" aria-label={`${item.name} ${hint}`} key={item.amount} defaultValue={item.amount}
              onBlur={event => Number(event.target.value) !== item.amount && act(`items/${item.id}`, "PUT", { ...item, amount: Number(event.target.value) })} />
          </div>}
          <button className="manage-remove" aria-label={`Remove ${item.name}`} title={`Remove ${item.name}`} onClick={() => window.confirm(`Remove ${item.name}? Past entries stay.`) && act(`items/${item.id}`, "DELETE")}>×</button>
        </div>)}
        {!itemsOf(kind).length && <p className="muted">Nothing here yet. Add your first one above.</p>}
      </div>
    </section>;
  }

  const visibleRows = rows.filter(item => {
    const matchesType = entryFilter === "all" || item.type === entryFilter;
    const haystack = `${item.category} ${item.note} ${item.mode} ${item.type}`.toLowerCase();
    return matchesType && haystack.includes(query.toLowerCase().trim());
  });

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">M</div><div><strong>My Money</strong><span>PERSONAL FINANCE</span></div></div>
      <p className="nav-caption">WORKSPACE</p>
      <nav className="side-nav" aria-label="Main navigation">
        {[["Overview", "01"], ["Transactions", "02"], ["Manage", "03"]].map(([name, number]) =>
          <button key={name} className={tab === name ? "nav-item active" : "nav-item"} onClick={() => setTab(name)}>
            <span className="nav-number">{number}</span>{name}
          </button>)}
      </nav>
      <div className="sidebar-bottom">
        <span className="online-dot" /> Your money, in focus
      </div>
    </aside>

    <main className="main-content">
      <header className="topbar">
        <div className="mobile-brand"><div className="brand-mark">M</div><strong>My Money</strong></div>
        <div className="topbar-controls">
          <MonthPicker value={ym} onChange={changeMonth} />
          <button className="theme-toggle" onClick={() => setTheme(current => current === "dark" ? "light" : "dark")} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
            <span aria-hidden="true">{theme === "dark" ? "☼" : "◐"}</span>{theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
        </div>
      </header>

      {msg && <div className={`status-banner ${msg === "Saving…" || msg.startsWith("Connecting") ? "" : "status-error"}`} role="status">{msg}</div>}

      {tab === "Overview" && <div className="page-content">
        <div className="page-heading">
          <div><p className="eyebrow">YOUR FINANCIAL SNAPSHOT</p><h1 className="tab-heading"><span className="tab-heading-icon"><TabIcon tab="Overview" /></span>Overview</h1><p className="muted">Here’s how things look for {monthLabel}.</p></div>
          <button className="primary-button" onClick={() => { setEntry(newEntry()); setTab("Transactions"); }}>＋ Add transaction</button>
        </div>

        <section className="summary-grid" aria-label="Monthly totals">
          <article className="summary-card"><div className="summary-label"><span className="summary-icon income-icon">↗</span>Income</div><strong>{inr(incomeTotal)}</strong><span className="summary-foot">{incomeEntries.length} {incomeEntries.length === 1 ? "transaction" : "transactions"}</span></article>
          <article className="summary-card"><div className="summary-label"><span className="summary-icon expense-icon">↙</span>Expenses</div><strong>{inr(expenseTotal)}</strong><span className="summary-foot">{expenses.length} {expenses.length === 1 ? "transaction" : "transactions"}</span></article>
          <article className="summary-card net-card"><div className="summary-label"><span className="summary-icon net-icon">＝</span>Net savings</div><strong className={net < 0 ? "negative" : ""}>{inr(net)}</strong><span className="summary-foot">{incomeTotal ? `${savingsRate}% of income saved` : "Add income to track your savings rate"}</span></article>
        </section>

        <section className="panel trend-panel">
          <div className="panel-heading"><div><p className="eyebrow">{year} PERFORMANCE</p><h2>Income &amp; expenses</h2></div>
            <div className="chart-legend"><span><i className="legend-income" />Income</span><span><i className="legend-expense" />Expenses</span></div>
          </div>
          <TrendChart data={monthly} />
        </section>

        <div className="analysis-grid">
          <section className="panel">
            <div className="panel-heading"><div><p className="eyebrow">SPENDING MIX</p><h2>Where it went</h2></div><span className="muted small-copy">{monthLabel}</span></div>
            <CategoryDonut categories={categories} total={expenseTotal} />
          </section>
          <section className="panel">
            <div className="panel-heading"><div><p className="eyebrow">BUDGET CHECK</p><h2>Category budgets</h2></div></div>
            {categories.length ? <div className="budget-list">{categories.slice(0, 7).map(item => {
              const over = item.budget > 0 && item.spent > item.budget;
              return <div className="budget-item" key={item.name}>
                <div className="budget-meta"><span>{item.name}</span><strong className={over ? "negative" : ""}>{inr(item.spent)} <small>{item.budget ? `/ ${inr(item.budget)}` : "spent"}</small></strong></div>
                <div className="progress-track"><i className={over ? "over-budget" : ""} style={{ width: `${item.budget ? Math.min(100, item.spent / item.budget * 100) : Math.min(100, item.spent / maxCategorySpend * 100)}%` }} /></div>
                <span className="budget-hint">{over ? `${inr(item.spent - item.budget)} over budget` : item.budget ? `${inr(Math.max(0, item.budget - item.spent))} remaining` : "No monthly budget set"}</span>
              </div>;
            })}</div> : <p className="empty-state">Add a category or log an expense to start tracking budgets.</p>}
          </section>
        </div>

        <div className="analysis-grid lower-grid">
          <section className="panel">
            <div className="panel-heading"><div><p className="eyebrow">SPENDING HABITS</p><h2>Needs vs. wants</h2></div></div>
            {expenseTotal ? <>
              <div className="need-want-bar"><i style={{ width: `${needs / expenseTotal * 100}%` }} /><i style={{ width: `${wants / expenseTotal * 100}%` }} /></div>
              <div className="need-want-stats"><div><span><i className="need-dot" />Needs</span><strong>{inr(needs)}</strong><small>{Math.round(needs / expenseTotal * 100)}% of spending</small></div><div><span><i className="want-dot" />Wants</span><strong>{inr(wants)}</strong><small>{Math.round(wants / expenseTotal * 100)}% of spending</small></div></div>
            </> : <p className="empty-state">Your needs and wants breakdown will show here.</p>}
          </section>
          <section className="panel">
            <div className="panel-heading"><div><p className="eyebrow">PAYMENT DETAILS</p><h2>By payment mode</h2></div></div>
            {paymentModes.length ? <div className="payment-list">{paymentModes.slice(0, 5).map((item, index) => <div className="payment-row" key={item.name}>
              <div className="payment-name"><i style={{ background: COLORS[index % COLORS.length] }} />{item.name}</div><strong>{inr(item.amount)}</strong>
              <div className="progress-track"><i style={{ width: `${item.amount / Math.max(1, expenseTotal) * 100}%`, background: COLORS[index % COLORS.length] }} /></div>
            </div>)}</div> : <p className="empty-state">Add payment modes to your expenses to see this breakdown.</p>}
          </section>
        </div>

        <section className="panel fixed-panel">
          <div className="panel-heading"><div><p className="eyebrow">RECURRING COSTS</p><h2>Fixed spends</h2></div><button className="text-button" onClick={() => setTab("Manage")}>Manage fixed spends →</button></div>
          {itemsOf("fixed").length ? <div className="fixed-list">{itemsOf("fixed").map(item => {
            const paid = rows.some(row => row.fixed_id === item.id);
            return <div className="fixed-row" key={item.id}><div><strong>{item.name}</strong><span>{inr(item.amount)} / month</span></div><button className={paid ? "paid-button" : "secondary-button"} disabled={paid || !item.amount} onClick={() => payFixed(item)}>{paid ? "Paid this month" : "Mark as paid"}</button></div>;
          })}</div> : <p className="empty-state">Add recurring costs in Manage to track them here.</p>}
        </section>

        <section className="panel recent-panel">
          <div className="panel-heading"><div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent transactions</h2></div><button className="text-button" onClick={() => setTab("Transactions")}>See all →</button></div>
          {rows.length ? <div className="recent-list">{rows.slice(0, 5).map(item => <div className="recent-row" key={item.id}>
            <div className={`transaction-symbol ${item.type}`}>{item.type === "income" ? "↗" : "↙"}</div><div className="recent-description"><strong>{item.category}</strong><span>{prettyDate(item.date)}{item.mode ? ` · ${item.mode}` : ""}</span></div>
            <strong className={item.type === "income" ? "positive" : ""}>{item.type === "income" ? "+" : "−"}{inr(item.amount)}</strong>
          </div>)}</div> : <p className="empty-state">No transactions yet. Add one to start building your overview.</p>}
        </section>
      </div>}

      {tab === "Transactions" && <div className="page-content">
        <div className="page-heading"><div><p className="eyebrow">YOUR MONEY, ORGANIZED</p><h1 className="tab-heading"><span className="tab-heading-icon"><TabIcon tab="Transactions" /></span>Transactions</h1><p className="muted">Add, review, and find entries for {monthLabel}.</p></div>
          <div className="export-actions"><button className="secondary-button" onClick={() => download(month)}>Export month</button><button className="secondary-button" onClick={() => download(0)}>Export year</button></div>
        </div>

        <section className="panel entry-panel">
          <div className="panel-heading"><div><p className="eyebrow">{entry.id ? "UPDATE ENTRY" : "QUICK ENTRY"}</p><h2>{entry.id ? "Edit transaction" : "Add a transaction"}</h2></div>
            <div className="type-toggle" role="group" aria-label="Transaction type">
              {["expense", "income"].map(type => <button type="button" key={type} className={entry.type === type ? "selected" : ""} onClick={() => setEntry(current => ({ ...current, type, category: "" }))}>{type === "expense" ? "Expense" : "Income"}</button>)}
            </div>
          </div>
          <form className="entry-form" onSubmit={submitEntry}>
            <label>Date<input type="date" value={entry.date} onChange={event => setEntryField("date", event.target.value)} required /></label>
            <label>Amount<input type="number" min="0.01" step="0.01" placeholder="0.00" value={entry.amount} onChange={event => setEntryField("amount", event.target.value)} required /></label>
            <label>{entry.type === "income" ? "Source" : "Category"}
              {entry.type === "income" ? <input maxLength="80" placeholder="e.g. Salary" value={entry.category} onChange={event => setEntryField("category", event.target.value)} required /> :
                <select value={entry.category} onChange={event => setEntryField("category", event.target.value)} required><option value="">Choose a category</option>{itemsOf("category").map(item => <option key={item.id} value={item.name}>{item.name}</option>)}</select>}
            </label>
            <label>Payment mode<select value={entry.mode} onChange={event => setEntryField("mode", event.target.value)}><option value="">Select (optional)</option>{itemsOf("mode").map(item => <option key={item.id} value={item.name}>{item.name}</option>)}</select></label>
            {entry.type === "expense" && <label>Need or want<select value={entry.need} onChange={event => setEntryField("need", event.target.value)}><option>Need</option><option>Want</option></select></label>}
            <label className="note-field">Note <span className="optional-label">OPTIONAL</span><input maxLength="200" placeholder="Add a short note" value={entry.note} onChange={event => setEntryField("note", event.target.value)} /></label>
            <div className="entry-submit-row"><button className="primary-button">{entry.id ? "Save changes" : "Add transaction"}</button>{entry.id && <button type="button" className="secondary-button" onClick={() => setEntry(newEntry())}>Cancel edit</button>}</div>
          </form>
          {entry.type === "expense" && !itemsOf("category").length && <p className="form-hint">You need a category first. <button className="inline-button" onClick={() => setTab("Manage")}>Add one in Manage →</button></p>}
        </section>

        <section className="panel transaction-panel">
          <div className="panel-heading transaction-heading"><div><p className="eyebrow">TRANSACTION HISTORY</p><h2>Entries <span className="count-pill">{visibleRows.length}</span></h2></div>
            <div className="entry-tools">
              <div className="filter-tabs" role="group" aria-label="Filter transactions">
                {[["all", "All"], ["expense", "Expenses"], ["income", "Income"]].map(([filter, title]) => <button key={filter} className={entryFilter === filter ? "selected" : ""} onClick={() => setEntryFilter(filter)}>{title}</button>)}
              </div>
              <input className="search-input" type="search" placeholder="Search entries" aria-label="Search transactions" value={query} onChange={event => setQuery(event.target.value)} />
            </div>
          </div>
          <div className="table-scroll"><table className="transactions-table">
            <thead><tr><th>Date</th><th>Category / source</th><th>Payment</th><th>Note</th><th>Type</th><th className="amount-column">Amount</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>{visibleRows.map(item => <tr key={item.id}>
              <td>{prettyDate(item.date)}</td><td className="category-cell">{item.category}<small>{item.need ? item.need : ""}</small></td><td>{item.mode || <span className="muted">—</span>}</td><td className="note-cell">{item.note || <span className="muted">—</span>}</td>
              <td><span className={`type-pill ${item.type}`}>{item.type}</span></td><td className={`amount-column ${item.type === "income" ? "positive" : ""}`}>{item.type === "income" ? "+" : "−"}{inr(item.amount)}</td>
              <td className="row-actions"><button className="icon-button" onClick={() => { setEntry({ ...item, amount: String(item.amount) }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button><button className="icon-button danger-text" onClick={() => window.confirm("Delete this transaction?") && act(`entries/${item.id}`, "DELETE")}>Delete</button></td>
            </tr>)}</tbody>
          </table></div>
          {!visibleRows.length && <div className="empty-state table-empty">{rows.length ? "No entries match your search." : "No entries for this month yet. Add your first transaction above."}</div>}
        </section>
      </div>}

      {tab === "Manage" && <div className="page-content">
        <div className="page-heading"><div><p className="eyebrow">MAKE IT YOURS</p><h1 className="tab-heading"><span className="tab-heading-icon"><TabIcon tab="Manage" /></span>Manage</h1><p className="muted">Set up categories, payment modes, and recurring costs.</p></div></div>
        <div className="manage-grid">
          {manage("category", "Categories", "Monthly budget ₹")}
          {manage("fixed", "Fixed spends", "Amount ₹")}
          {manage("mode", "Payment modes")}
        </div>
      </div>}
      <footer className="app-footer">A little more clarity, every month.</footer>
    </main>
  </div>;
}

createRoot(document.getElementById("root")).render(<App />);
