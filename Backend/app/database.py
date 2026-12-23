"""MySQL is the default. DATABASE_URL is used by isolated automated tests."""
import os
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy import create_engine, URL, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import StaticPool
ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")
DB_URL = os.getenv("DATABASE_URL") or URL.create(
    "mysql+pymysql", username=os.getenv("DB_USER", "vitalsense"),
    password=os.getenv("DB_PASSWORD", "ChangeThisLocalPassword"),
    host=os.getenv("DB_HOST", "127.0.0.1"), port=int(os.getenv("DB_PORT", "3306")),
    database=os.getenv("DB_NAME", "vitalsense_db"), query={"charset": "utf8mb4"})
options = {"pool_pre_ping": True}
if str(DB_URL).startswith("sqlite"):
    options["connect_args"] = {"check_same_thread": False}
    if str(DB_URL).endswith(":memory:"):
        options["poolclass"] = StaticPool
engine = create_engine(DB_URL, **options)
if engine.dialect.name == "sqlite":
    @event.listens_for(engine, "connect")
    def fk_on(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
class Base(DeclarativeBase):
    pass
def get_db():
    with SessionLocal() as db:
        yield db
