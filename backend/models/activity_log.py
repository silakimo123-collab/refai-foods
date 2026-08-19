from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime
from database import Base

class ActivityLog(Base):
    __tablename__ = "activity_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    action = Column(String(100), nullable=False)
    details = Column(Text, default="")
    admin_user = Column(String(100), default="admin")
    created_at = Column(DateTime, default=datetime.utcnow)
