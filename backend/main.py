import logging
import shutil
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse, FileResponse, JSONResponse
from pathlib import Path

from config import ALLOWED_ORIGINS, SYNC_INTERVAL_SECONDS
from database import init_db, SessionLocal
from services.inventory_sync import full_sync

from routers import products, branches, orders, auth, admin
from routers import payments, reviews, notifications, reports, news, customers

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "ويب سايت"
UPLOAD_DIR = FRONTEND_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing database...")
    init_db()

    logger.info("Running initial sync...")
    db = SessionLocal()
    try:
        results = await full_sync(db)
        logger.info(f"Initial sync results: {results}")
    except Exception as e:
        logger.error(f"Initial sync failed: {e}")
    finally:
        db.close()

    yield
    logger.info("Shutting down...")


app = FastAPI(
    title="Refai Foods API",
    description="API for Refai Foods sweets shop branches - stock, products, and orders",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(products.router)
app.include_router(branches.router)
app.include_router(orders.router)
app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(payments.router)
app.include_router(reviews.router)
app.include_router(notifications.router)
app.include_router(reports.router)
app.include_router(news.router)
app.include_router(customers.router)


@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...)):
    if not file.content_type or not file.content_type.startswith("image/"):
        return JSONResponse(status_code=400, content={"detail": "Only image files are allowed."})

    ext = Path(file.filename).suffix if file.filename else ".png"
    filename = f"{uuid.uuid4().hex}{ext}"
    filepath = UPLOAD_DIR / filename

    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return {"url": f"/uploads/{filename}"}


if FRONTEND_DIR.exists():
    app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
    app.mount("/css", StaticFiles(directory=str(FRONTEND_DIR / "css")), name="css")
    app.mount("/js", StaticFiles(directory=str(FRONTEND_DIR / "js")), name="js")
    app.mount("/images", StaticFiles(directory=str(FRONTEND_DIR / "images")), name="images")

    @app.get("/", response_class=HTMLResponse)
    async def serve_index():
        return FileResponse(str(FRONTEND_DIR / "index.html"))

    @app.get("/admin.html", response_class=HTMLResponse)
    async def serve_admin():
        return FileResponse(str(FRONTEND_DIR / "admin.html"))
else:
    logger.warning(f"Frontend directory not found: {FRONTEND_DIR}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
