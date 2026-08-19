import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from sqlalchemy.orm import Session
from database import get_db
from models.product import Product, Branch, BranchInventory
from models.order import Order, OrderItem

router = APIRouter(prefix="/api/orders", tags=["Orders"])


class OrderItemCreate(BaseModel):
    product_id: int
    quantity: float


class OrderCreate(BaseModel):
    customer_name: str
    customer_phone: str
    customer_address: str = ""
    branch_id: Optional[int] = None
    items: List[OrderItemCreate]
    payment_method: str = "cash"
    notes: str = ""


def deduct_inventory(db: Session, branch_id: int, items: list):
    for item in items:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")

        inv = db.query(BranchInventory).filter(
            BranchInventory.branch_id == branch_id,
            BranchInventory.product_id == item.product_id,
        ).first()

        if not inv:
            raise HTTPException(
                status_code=400,
                detail=f"المنتج '{product.name_ar or product.name}' غير متوفر في هذا الفرع"
            )

        if inv.available_quantity < item.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"المخزون غير كافي للمنتج '{product.name_ar or product.name}' — المتوفر: {inv.available_quantity}"
            )

        inv.quantity -= item.quantity
        inv.available_quantity = inv.quantity - inv.reserved_quantity
        inv.last_synced = datetime.utcnow()


def restore_inventory(db: Session, order):
    if not order.branch_id:
        return
    items = db.query(OrderItem).filter(OrderItem.order_id == order.id).all()
    for item in items:
        inv = db.query(BranchInventory).filter(
            BranchInventory.branch_id == order.branch_id,
            BranchInventory.product_id == item.product_id,
        ).first()
        if inv:
            inv.quantity += item.quantity
            inv.available_quantity = inv.quantity - inv.reserved_quantity
            inv.last_synced = datetime.utcnow()


@router.post("")
def create_order(data: OrderCreate, db: Session = Depends(get_db)):
    if not data.items:
        raise HTTPException(status_code=400, detail="Order must have at least one item")

    order_number = f"HLC-{datetime.utcnow().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

    total = 0.0
    order_items = []
    for item in data.items:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")
        item_total = product.price * item.quantity
        total += item_total
        order_items.append(OrderItem(
            product_id=product.id,
            product_name=product.name,
            quantity=item.quantity,
            unit_price=product.price,
            total_price=item_total,
        ))

    if data.branch_id:
        branch = db.query(Branch).filter(Branch.id == data.branch_id).first()
        if not branch:
            raise HTTPException(status_code=404, detail="Branch not found")
        deduct_inventory(db, data.branch_id, data.items)

    order = Order(
        order_number=order_number,
        customer_name=data.customer_name,
        customer_phone=data.customer_phone,
        customer_address=data.customer_address,
        branch_id=data.branch_id,
        total_amount=total,
        status="pending",
        payment_method=data.payment_method,
        notes=data.notes,
    )
    db.add(order)
    db.flush()

    for oi in order_items:
        oi.order_id = order.id
        db.add(oi)

    db.commit()
    db.refresh(order)

    return {
        "id": order.id,
        "order_number": order.order_number,
        "total_amount": order.total_amount,
        "status": order.status,
        "created_at": order.created_at.isoformat(),
    }


@router.get("/{order_number}")
def get_order(order_number: str, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.order_number == order_number).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    items = db.query(OrderItem).filter(OrderItem.order_id == order.id).all()
    branch_name = ""
    if order.branch_id:
        branch = db.query(Branch).filter(Branch.id == order.branch_id).first()
        if branch:
            branch_name = branch.name_ar or branch.name

    return {
        "id": order.id,
        "order_number": order.order_number,
        "customer_name": order.customer_name,
        "customer_phone": order.customer_phone,
        "customer_address": order.customer_address,
        "branch_id": order.branch_id,
        "branch_name": branch_name,
        "total_amount": order.total_amount,
        "status": order.status,
        "payment_method": order.payment_method,
        "payment_status": order.payment_status,
        "notes": order.notes,
        "created_at": order.created_at.isoformat(),
        "items": [
            {
                "product_name": i.product_name,
                "quantity": i.quantity,
                "unit_price": i.unit_price,
                "total_price": i.total_price,
            }
            for i in items
        ],
    }


@router.get("")
def list_orders(
    status: str = None,
    phone: str = None,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    q = db.query(Order)
    if status:
        q = q.filter(Order.status == status)
    if phone:
        q = q.filter(Order.customer_phone == phone)
    orders = q.order_by(Order.created_at.desc()).limit(limit).all()
    return [
        {
            "id": o.id,
            "order_number": o.order_number,
            "customer_name": o.customer_name,
            "customer_phone": o.customer_phone,
            "total_amount": o.total_amount,
            "status": o.status,
            "payment_status": o.payment_status,
            "created_at": o.created_at.isoformat(),
        }
        for o in orders
    ]
