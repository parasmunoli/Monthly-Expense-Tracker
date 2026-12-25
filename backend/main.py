import os, io, secrets, datetime as dt
from typing import Literal, Optional
from fastapi import FastAPI, Depends, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import create_engine, MetaData, Table, Column, Integer, String, Float, Date, select
from openpyxl import Workbook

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
md.create_all(db)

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

def auth(x_key: str = Header("")):
    if not secrets.compare_digest(x_key.encode(), KEY.encode()): raise HTTPException(401, "Wrong password")

app = FastAPI(dependencies=[Depends(auth)])
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("ORIGINS", "http://localhost:5173").split(","),
                   allow_methods=["*"], allow_headers=["*"])
TABLES = {"items": items, "entries": entries}

def rows(c, q): return [dict(r) for r in c.execute(q).mappings()]

@app.get("/api/data")
def data():
    with db.connect() as c:
        return {"items": rows(c, select(items).order_by(items.c.id)),
                "entries": rows(c, select(entries).order_by(entries.c.date.desc(), entries.c.id.desc()))}

def save(table, values, id=None):
    with db.begin() as c:
        if id is None: c.execute(table.insert().values(**values))
        elif not c.execute(table.update().where(table.c.id == id).values(**values)).rowcount:
            raise HTTPException(404, "Not found")
    return {"ok": True}

@app.post("/api/items")
def add_item(x: Item): return save(items, x.model_dump())
@app.put("/api/items/{id}")
def edit_item(id: int, x: Item): return save(items, x.model_dump(), id)
@app.post("/api/entries")
def add_entry(x: Entry):
    if x.fixed_id:
        with db.connect() as c:
            for r in c.execute(select(entries.c.date).where(entries.c.fixed_id == x.fixed_id)):
                if (r.date.year, r.date.month) == (x.date.year, x.date.month): raise HTTPException(409, "Already paid this month")
    return save(entries, x.model_dump())
@app.put("/api/entries/{id}")
def edit_entry(id: int, x: Entry): return save(entries, x.model_dump(), id)
@app.delete("/api/{kind}/{id}")
def remove(kind: Literal["items", "entries"], id: int):
    t = TABLES[kind]
    with db.begin() as c: c.execute(t.delete().where(t.c.id == id))
    return {"ok": True}

@app.get("/api/export")
def export(year: int, month: int = 0):
    d = data()
    es = [e for e in d["entries"] if e["date"].year == year and month in (0, e["date"].month)]
    wb = Workbook(); s = wb.active; s.title = "Entries"
    s.append(["Date", "Type", "Category", "Payment mode", "Amount", "Need/Want", "Note"])
    for e in reversed(es): s.append([e[k] for k in ("date", "type", "category", "mode", "amount", "need", "note")])
    for title, key in (("By category", "category"), ("By payment mode", "mode")):
        t = wb.create_sheet(title); t.append([title[3:].title(), "Spent"]); tot = {}
        for e in es:
            if e["type"] == "expense": tot[e[key]] = tot.get(e[key], 0) + e["amount"]
        for pair in tot.items(): t.append(list(pair))
    f = wb.create_sheet("Lists"); f.append(["Kind", "Name", "Budget or fixed amount"])
    for i in d["items"]: f.append([i["kind"], i["name"], i["amount"]])
    for ws in wb:
        ws.freeze_panes = "A2"
        for col in "ABCDEFG": ws.column_dimensions[col].width = 20
        for row in ws:
            for cell in row:
                if isinstance(cell.value, str): cell.data_type = "s"  # never run typed text as a formula
                if isinstance(cell.value, float): cell.number_format = "₹#,##0.00"
    b = io.BytesIO(); wb.save(b); b.seek(0)
    return StreamingResponse(b, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
