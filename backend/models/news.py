from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from database import Base


class NewsOffer(Base):
    __tablename__ = "news_offers"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(300), nullable=False)
    title_ar = Column(String(300), default="")
    content = Column(Text, default="")
    content_ar = Column(Text, default="")
    image_url = Column(Text, default="")
    type = Column(String(30), default="offer")
    discount_percent = Column(Integer, default=0)
    start_date = Column(DateTime, nullable=True)
    end_date = Column(DateTime, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
