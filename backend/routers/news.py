from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from sqlalchemy.orm import Session
from database import get_db
from models.news import NewsOffer

router = APIRouter(prefix="/api/news", tags=["News & Offers"])


class NewsCreate(BaseModel):
    title: str
    title_ar: str = ""
    content: str = ""
    content_ar: str = ""
    image_url: str = ""
    type: str = "offer"
    discount_percent: int = 0
    start_date: Optional[str] = None
    end_date: Optional[str] = None


class NewsUpdate(BaseModel):
    title: Optional[str] = None
    title_ar: Optional[str] = None
    content: Optional[str] = None
    content_ar: Optional[str] = None
    image_url: Optional[str] = None
    type: Optional[str] = None
    discount_percent: Optional[int] = None
    is_active: Optional[bool] = None


@router.get("/all")
def list_all_news(db: Session = Depends(get_db)):
    items = (
        db.query(NewsOffer)
        .order_by(NewsOffer.created_at.desc())
        .all()
    )
    result = []
    for n in items:
        result.append({
            "id": n.id,
            "title": n.title,
            "title_ar": n.title_ar,
            "content": n.content,
            "content_ar": n.content_ar,
            "image_url": n.image_url,
            "type": n.type,
            "discount_percent": n.discount_percent,
            "is_active": n.is_active,
            "start_date": n.start_date.isoformat() if n.start_date else None,
            "end_date": n.end_date.isoformat() if n.end_date else None,
            "created_at": n.created_at.isoformat(),
        })
    return result


@router.get("")
def list_news(db: Session = Depends(get_db)):
    now = datetime.utcnow()
    items = (
        db.query(NewsOffer)
        .filter(NewsOffer.is_active == True)
        .order_by(NewsOffer.created_at.desc())
        .all()
    )
    result = []
    for n in items:
        if n.start_date and n.start_date > now:
            continue
        if n.end_date and n.end_date < now:
            continue
        result.append({
            "id": n.id,
            "title": n.title_ar or n.title,
            "content": n.content_ar or n.content,
            "image_url": n.image_url,
            "type": n.type,
            "discount_percent": n.discount_percent,
            "start_date": n.start_date.isoformat() if n.start_date else None,
            "end_date": n.end_date.isoformat() if n.end_date else None,
            "created_at": n.created_at.isoformat(),
        })
    return result


@router.get("/{news_id}")
def get_news(news_id: int, db: Session = Depends(get_db)):
    n = db.query(NewsOffer).filter(NewsOffer.id == news_id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Not found")
    return {
        "id": n.id,
        "title": n.title_ar or n.title,
        "content": n.content_ar or n.content,
        "image_url": n.image_url,
        "type": n.type,
        "discount_percent": n.discount_percent,
        "start_date": n.start_date.isoformat() if n.start_date else None,
        "end_date": n.end_date.isoformat() if n.end_date else None,
        "created_at": n.created_at.isoformat(),
    }


@router.post("")
def create_news(data: NewsCreate, db: Session = Depends(get_db)):
    start = None
    end = None
    if data.start_date:
        start = datetime.fromisoformat(data.start_date)
    if data.end_date:
        end = datetime.fromisoformat(data.end_date)

    n = NewsOffer(
        title=data.title,
        title_ar=data.title_ar,
        content=data.content,
        content_ar=data.content_ar,
        image_url=data.image_url,
        type=data.type,
        discount_percent=data.discount_percent,
        start_date=start,
        end_date=end,
    )
    db.add(n)
    db.commit()
    db.refresh(n)
    return {"id": n.id, "message": "Created successfully"}


@router.put("/{news_id}")
def update_news(news_id: int, data: NewsUpdate, db: Session = Depends(get_db)):
    n = db.query(NewsOffer).filter(NewsOffer.id == news_id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Not found")
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(n, field, value)
    db.commit()
    db.refresh(n)
    return {"message": "Updated successfully"}


@router.delete("/{news_id}")
def delete_news(news_id: int, db: Session = Depends(get_db)):
    n = db.query(NewsOffer).filter(NewsOffer.id == news_id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(n)
    db.commit()
    return {"message": "Deleted"}
