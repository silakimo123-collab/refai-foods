from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from database import get_db
from models.customer import Customer

router = APIRouter(prefix="/api/customers", tags=["customers"])


class CustomerRegisterRequest(BaseModel):
    name: str
    phone: str


class CustomerLoginRequest(BaseModel):
    phone: str


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None


def customer_to_dict(c: Customer):
    return {
        "id": c.id,
        "name": c.name,
        "phone": c.phone,
        "is_active": c.is_active,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


@router.post("/register")
def register_customer(req: CustomerRegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(Customer).filter(Customer.phone == req.phone).first()
    if existing:
        existing.name = req.name
        db.commit()
        db.refresh(existing)
        return {"id": existing.id, "name": existing.name, "phone": existing.phone, "message": "تم تحديث البيانات"}
    customer = Customer(name=req.name, phone=req.phone)
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return {"id": customer.id, "name": customer.name, "phone": customer.phone, "message": "تم التسجيل بنجاح"}


@router.post("/login")
def login_customer(req: CustomerLoginRequest, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.phone == req.phone).first()
    if not customer:
        raise HTTPException(status_code=404, detail="العميل غير موجود")
    return {"id": customer.id, "name": customer.name, "phone": customer.phone}


@router.get("/")
def list_customers(db: Session = Depends(get_db)):
    customers = db.query(Customer).order_by(Customer.created_at.desc()).all()
    return [customer_to_dict(c) for c in customers]


@router.get("/{customer_id}")
def get_customer(customer_id: int, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="العميل غير موجود")
    return customer_to_dict(customer)


@router.put("/{customer_id}")
def update_customer(customer_id: int, data: CustomerUpdate, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="العميل غير موجود")
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(customer, field, value)
    db.commit()
    db.refresh(customer)
    return {"message": "Updated successfully"}


@router.delete("/{customer_id}")
def delete_customer(customer_id: int, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="العميل غير موجود")
    customer.is_active = False
    db.commit()
    return {"message": "Deleted"}
