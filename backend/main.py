import os, io, secrets, datetime as dt
from typing import Literal, Optional
from fastapi import APIRouter, FastAPI, Depends, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import create_engine, MetaData, Table, Column, Integer, String, Float, Date, Boolean, Index, select

from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))  # real environment variables win

url = os.getenv("DATABASE_URL", "sqlite:///money.db")
for p in ("postgres://", "postgresql://"):
    if url.startswith(p): url = "postgresql+psycopg://" + url[len(p):]
db = create_engine(url, pool_pre_ping=True)
KEY = os.environ["APP_KEY"]  # your login password
md = MetaData()
items = Table("items", md, Column("id", Integer, primary_key=True), Column("kind", String(10)),
              Column("name", String(80)), Column("amount", Float))
entries = Table("entries", md, Column("id", Integer, primary_key=True), Column("date", Date),
    Column("type", String(10)), Column("category", String(80)), Column("mode", String(80)),
    Column("amount", Float), Column("note", String(200)), Column("need", String(10)), Column("fixed_id", Integer))
entries_date_index = Index("ix_entries_date_id", entries.c.date, entries.c.id)
entries_fixed_index = Index("ix_entries_fixed_id_date", entries.c.fixed_id, entries.c.date)
habits = Table("habits", md, Column("id", Integer, primary_key=True), Column("name", String(60), nullable=False),
    Column("position", Integer, nullable=False), Column("active", Boolean, nullable=False, default=True))
habit_checks = Table("habit_checks", md, Column("habit_id", Integer, primary_key=True),
    Column("date", Date, primary_key=True))
habit_checks_date_index = Index("ix_habit_checks_date_habit_id", habit_checks.c.date, habit_checks.c.habit_id)
habit_moments = Table("habit_moments", md, Column("date", Date, primary_key=True),
    Column("moment", String(240), nullable=False))
md.create_all(db)
for index in (entries_date_index, entries_fixed_index, habit_checks_date_index):
    index.create(db, checkfirst=True)

with db.begin() as c:  # first run: load your lists
    if not c.execute(select(items.c.id)).first():
        cats = "Room Rent,RentMojo,Investment / SIP,Electricity,Water / Utilities,Groceries,Vegetables,Food / Dining,Protein / Supplements,Paneer / Dairy,Oats / Breakfast,Shopping,Clothes,Traveling,Fuel / Transport,Entertainment,Subscriptions,Medical,Phone / Internet,Credit Card Bill,Gifts,Miscellaneous"
        modes = "PhonePe,GPay,Cash,BHIM,HDFC Credit Card,SBI Credit Card,Bank Transfer,Other"
        rows = [("category", n, 0) for n in cats.split(",")] + [("mode", n, 0) for n in modes.split(",")]
        rows += [("fixed", "Room Rent", 7000), ("fixed", "RentMojo", 495), ("fixed", "Investment / SIP", 5000), ("fixed", "Electricity", 400)]
        c.execute(items.insert(), [dict(kind=k, name=n, amount=a) for k, n, a in rows])

class Item(BaseModel):
    kind: Literal["category", "mode", "fixed"]
    name: str = Field(min_length=1, max_length=80)
    amount: float = Field(0, ge=0)

class Entry(BaseModel):
    date: dt.date
    type: Literal["expense", "income"] = "expense"
    category: str = Field(min_length=1, max_length=80)
    mode: str = Field("", max_length=80)
    amount: float = Field(gt=0)
    note: str = Field("", max_length=200)
    need: str = Field("", max_length=10)
    fixed_id: Optional[int] = None

class Habit(BaseModel):
    name: str = Field(min_length=1, max_length=60)

class HabitCompletion(BaseModel):
    date: dt.date
    habit_id: int = Field(gt=0)
    done: bool

class MemorableMoment(BaseModel):
    date: dt.date
    moment: str = Field(max_length=240)

def auth(x_key: str = Header("")):
    if not secrets.compare_digest(x_key.encode(), KEY.encode()): raise HTTPException(401, "Wrong password")

app = FastAPI(dependencies=[Depends(auth)])
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("ORIGINS", "http://localhost:5173").split(","),
                   allow_methods=["*"], allow_headers=["*"])
TABLES = {"items": items, "entries": entries}

def rows(c, q): return [dict(r) for r in c.execute(q).mappings()]

expense_api = APIRouter(prefix="/api/monthly-expense-tracker", tags=["Monthly expense tracker"])

@expense_api.get("/data")
def data(year: int = dt.date.today().year):
    if year < 1 or year > 9998:
        raise HTTPException(422, "Year must be between 1 and 9998")
    start = dt.date(year, 1, 1)
    end = dt.date(year + 1, 1, 1)
    with db.connect() as c:
        return {"items": rows(c, select(items).order_by(items.c.id)),
                "entries": rows(c, select(entries).where(entries.c.date >= start, entries.c.date < end)
                    .order_by(entries.c.date.desc(), entries.c.id.desc()))}

def save(table, values, id=None):
    with db.begin() as c:
        if id is None: c.execute(table.insert().values(**values))
        elif not c.execute(table.update().where(table.c.id == id).values(**values)).rowcount:
            raise HTTPException(404, "Not found")
    return {"ok": True}

@expense_api.post("/items")
def add_item(x: Item): return save(items, x.model_dump())
@expense_api.put("/items/{id}")
def edit_item(id: int, x: Item): return save(items, x.model_dump(), id)
@expense_api.post("/entries")
def add_entry(x: Entry):
    if x.fixed_id:
        month_start = dt.date(x.date.year, x.date.month, 1)
        conditions = [entries.c.fixed_id == x.fixed_id, entries.c.date >= month_start]
        if x.date.year < 9999 or x.date.month < 12:
            next_year = x.date.year + (1 if x.date.month == 12 else 0)
            next_month = 1 if x.date.month == 12 else x.date.month + 1
            conditions.append(entries.c.date < dt.date(next_year, next_month, 1))
        with db.connect() as c:
            if c.execute(select(entries.c.id).where(*conditions).limit(1)).first():
                raise HTTPException(409, "Already paid this month")
    return save(entries, x.model_dump())
@expense_api.put("/entries/{id}")
def edit_entry(id: int, x: Entry): return save(entries, x.model_dump(), id)
@expense_api.delete("/{kind}/{id}")
def remove(kind: Literal["items", "entries"], id: int):
    t = TABLES[kind]
    with db.begin() as c: c.execute(t.delete().where(t.c.id == id))
    return {"ok": True}

@expense_api.get("/export")
def export(year: int, month: int = 0):
    from openpyxl import Workbook

    if year < 1 or year > 9998:
        raise HTTPException(422, "Year must be between 1 and 9998")
    if month < 0 or month > 12:
        raise HTTPException(422, "Month must be between 0 and 12")
    start = dt.date(year, month or 1, 1)
    if month == 12:
        end = dt.date(year + 1, 1, 1)
    elif month:
        end = dt.date(year, month + 1, 1)
    else:
        end = dt.date(year + 1, 1, 1)
    statement = (
        select(entries).where(entries.c.date >= start, entries.c.date < end)
        .order_by(entries.c.date.desc(), entries.c.id.desc())
    )
    with db.connect() as c:
        es = rows(c, statement)
        export_items = rows(c, select(items).order_by(items.c.id))
    wb = Workbook(); s = wb.active; s.title = "Entries"
    s.append(["Date", "Type", "Category", "Payment mode", "Amount", "Need/Want", "Note"])
    for e in reversed(es): s.append([e[k] for k in ("date", "type", "category", "mode", "amount", "need", "note")])
    for title, key in (("By category", "category"), ("By payment mode", "mode")):
        t = wb.create_sheet(title); t.append([title[3:].title(), "Spent"]); tot = {}
        for e in es:
            if e["type"] == "expense": tot[e[key]] = tot.get(e[key], 0) + e["amount"]
        for pair in tot.items(): t.append(list(pair))
    f = wb.create_sheet("Lists"); f.append(["Kind", "Name", "Budget or fixed amount"])
    for i in export_items: f.append([i["kind"], i["name"], i["amount"]])
    for ws in wb:
        ws.freeze_panes = "A2"
        for col in "ABCDEFG": ws.column_dimensions[col].width = 20
        for row in ws:
            for cell in row:
                if isinstance(cell.value, str): cell.data_type = "s"  # never run typed text as a formula
                if isinstance(cell.value, float): cell.number_format = "₹#,##0.00"
    b = io.BytesIO(); wb.save(b); b.seek(0)
    return StreamingResponse(b, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

app.include_router(expense_api)

habit_api = APIRouter(prefix="/api/daily-habit-tracker", tags=["Daily habit tracker"])

def parse_month(value):
    try:
        start = dt.date.fromisoformat(value + "-01")
    except ValueError:
        raise HTTPException(422, "Month must use YYYY-MM format")
    if len(value) != 7:
        raise HTTPException(422, "Month must use YYYY-MM format")
    if start.year == dt.MAXYEAR and start.month == 12:
        raise HTTPException(422, "Month is outside the supported date range")
    if start.month == 12:
        end = dt.date(start.year + 1, 1, 1)
    else:
        end = dt.date(start.year, start.month + 1, 1)
    return start, end

@habit_api.get("/month/{month}")
def habit_month(month: str):
    start, end = parse_month(month)
    with db.connect() as c:
        active_habits = rows(c, select(habits).where(habits.c.active.is_(True)).order_by(habits.c.position, habits.c.id))
        checks = c.execute(select(habit_checks.c.date, habit_checks.c.habit_id)
            .where(habit_checks.c.date >= start, habit_checks.c.date < end)).all()
        moments = c.execute(select(habit_moments.c.date, habit_moments.c.moment)
            .where(habit_moments.c.date >= start, habit_moments.c.date < end)).all()

    check_map = {}
    for check in checks:
        check_map.setdefault(check.date, []).append(check.habit_id)
    moment_map = {row.date: row.moment for row in moments}
    day_count = (end - start).days
    days = [
        {
            "date": start + dt.timedelta(days=offset),
            "memorable_moment": moment_map.get(start + dt.timedelta(days=offset), ""),
            "completed_habit_ids": check_map.get(start + dt.timedelta(days=offset), []),
        }
        for offset in range(day_count)
    ]
    return {"habits": active_habits, "days": days}

@habit_api.post("/habits")
def add_habit(habit: Habit):
    name = habit.name.strip()
    if not name:
        raise HTTPException(422, "Habit name cannot be blank")
    with db.begin() as c:
        position = max(c.execute(select(habits.c.position).where(habits.c.active.is_(True))).scalars(), default=-1) + 1
        result = c.execute(habits.insert().values(name=name, position=position, active=True))
        habit_id = result.inserted_primary_key[0]
    return {"id": habit_id, "name": name, "position": position, "active": True}

@habit_api.put("/habits/{habit_id}")
def edit_habit(habit_id: int, habit: Habit):
    name = habit.name.strip()
    if not name:
        raise HTTPException(422, "Habit name cannot be blank")
    with db.begin() as c:
        result = c.execute(habits.update().where(habits.c.id == habit_id, habits.c.active.is_(True)).values(name=name))
        if not result.rowcount:
            raise HTTPException(404, "Habit not found")
    return {"ok": True}

@habit_api.delete("/habits/{habit_id}")
def archive_habit(habit_id: int):
    with db.begin() as c:
        result = c.execute(habits.update().where(habits.c.id == habit_id, habits.c.active.is_(True)).values(active=False))
        if not result.rowcount:
            raise HTTPException(404, "Habit not found")
    return {"ok": True}

@habit_api.put("/completion")
def set_habit_completion(completion: HabitCompletion):
    with db.begin() as c:
        if not c.execute(select(habits.c.id).where(
            habits.c.id == completion.habit_id, habits.c.active.is_(True)
        )).first():
            raise HTTPException(404, "Habit not found")
        condition = (habit_checks.c.habit_id == completion.habit_id) & (habit_checks.c.date == completion.date)
        existing = c.execute(select(habit_checks.c.habit_id).where(condition)).first()
        if completion.done and existing:
            return {"ok": True}
        if completion.done:
            c.execute(habit_checks.insert().values(habit_id=completion.habit_id, date=completion.date))
        elif existing:
            c.execute(habit_checks.delete().where(condition))
    return {"ok": True}

@habit_api.put("/moment")
def set_memorable_moment(moment: MemorableMoment):
    text = moment.moment.strip()
    with db.begin() as c:
        existing = c.execute(select(habit_moments.c.date).where(habit_moments.c.date == moment.date)).first()
        if not text and existing:
            c.execute(habit_moments.delete().where(habit_moments.c.date == moment.date))
        elif text and existing:
            c.execute(habit_moments.update().where(habit_moments.c.date == moment.date).values(moment=text))
        elif text:
            c.execute(habit_moments.insert().values(date=moment.date, moment=text))
    return {"ok": True}

app.include_router(habit_api)
