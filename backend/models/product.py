from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from database import Base


class Branch(Base):
    __tablename__ = "branches"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    name_ar = Column(String(200), nullable=False)
    address = Column(Text, default="")
    city = Column(String(100), default="")
    phone = Column(String(50), default="")
    latitude = Column(Float, default=0.0)
    longitude = Column(Float, default=0.0)
    is_active = Column(Boolean, default=True)
    ls_central_store_code = Column(String(50), default="")
    bc_location_code = Column(String(50), default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    inventories = relationship("BranchInventory", back_populates="branch")


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    item_no = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(300), nullable=False)
    name_ar = Column(String(300), default="")
    description = Column(Text, default="")
    description_ar = Column(Text, default="")
    category = Column(String(100), default="")
    category_ar = Column(String(100), default="")
    price = Column(Float, default=0.0)
    image_url = Column(Text, default="")
    is_active = Column(Boolean, default=True)
    unit_of_measure = Column(String(50), default="PCS")
    created_at = Column(DateTime, default=datetime.utcnow)

    inventories = relationship("BranchInventory", back_populates="product")


class BranchInventory(Base):
    __tablename__ = "branch_inventory"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Float, default=0.0)
    reserved_quantity = Column(Float, default=0.0)
    available_quantity = Column(Float, default=0.0)
    last_synced = Column(DateTime, default=datetime.utcnow)

    branch = relationship("Branch", back_populates="inventories")
    product = relationship("Product", back_populates="inventories")
