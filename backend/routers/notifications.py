from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.orm import Session
from database import get_db
from models.notification import Notification, PushSubscription

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


class NotificationCreate(BaseModel):
    title: str
    title_ar: str = ""
    message: str
    message_ar: str = ""
    type: str = "info"
    target: str = "all"


class PushSubscribeRequest(BaseModel):
    endpoint: str
    p256dh: str
    auth: str


@router.get("")
def list_notifications(limit: int = 20, db: Session = Depends(get_db)):
    notifications = (
        db.query(Notification)
        .order_by(Notification.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": n.id,
            "title": n.title_ar or n.title,
            "message": n.message_ar or n.message,
            "type": n.type,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in notifications
    ]


@router.put("/{notification_id}/read")
def mark_read(notification_id: int, db: Session = Depends(get_db)):
    n = db.query(Notification).filter(Notification.id == notification_id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.is_read = True
    db.commit()
    return {"message": "Marked as read"}


@router.post("/subscribe")
def subscribe_push(data: PushSubscribeRequest, db: Session = Depends(get_db)):
    existing = db.query(PushSubscription).filter(
        PushSubscription.endpoint == data.endpoint
    ).first()
    if existing:
        return {"message": "Already subscribed"}
    sub = PushSubscription(
        endpoint=data.endpoint,
        p256dh=data.p256dh,
        auth=data.auth,
    )
    db.add(sub)
    db.commit()
    return {"message": "Subscribed successfully"}


@router.get("/admin/all")
def admin_list_notifications(db: Session = Depends(get_db)):
    notifications = (
        db.query(Notification)
        .order_by(Notification.created_at.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "id": n.id,
            "title": n.title,
            "title_ar": n.title_ar,
            "message": n.message,
            "message_ar": n.message_ar,
            "type": n.type,
            "target": n.target,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in notifications
    ]


@router.post("/admin/send")
def send_notification(data: NotificationCreate, db: Session = Depends(get_db)):
    n = Notification(
        title=data.title,
        title_ar=data.title_ar,
        message=data.message,
        message_ar=data.message_ar,
        type=data.type,
        target=data.target,
    )
    db.add(n)
    db.commit()
    return {"message": "Notification sent", "id": n.id}
