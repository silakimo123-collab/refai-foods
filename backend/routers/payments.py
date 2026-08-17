import logging
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from typing import List, Optional
from sqlalchemy.orm import Session
from database import get_db
from models.order import Order, OrderItem
from models.product import Product
from services.paymob import paymob

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/payments", tags=["Payments"])


class PaymentRequest(BaseModel):
    order_id: int
    billing_name: str
    billing_email: str = ""
    billing_phone: str
    billing_address: str = ""
    billing_city: str = ""
    billing_state: str = ""
    billing_country: str = "EG"
    payment_method: str = "card"


@router.post("/create")
async def create_payment(data: PaymentRequest, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.id == data.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if order.payment_status == "paid":
        raise HTTPException(status_code=400, detail="Order already paid")

    items = db.query(OrderItem).filter(OrderItem.order_id == order.id).all()
    paymob_items = [
        {
            "name": i.product_name,
            "amount": i.unit_price,
            "quantity": i.quantity,
        }
        for i in items
    ]

    paymob_order = await paymob.create_order(
        amount=order.total_amount,
        items=paymob_items,
        shipping_data={
            "first_name": data.billing_name,
            "phone_number": data.billing_phone,
            "email": data.billing_email,
            "city": data.billing_city,
            "street": data.billing_address,
            "state": data.billing_state,
            "country": data.billing_country,
        },
    )

    billing_data = {
        "first_name": data.billing_name,
        "phone_number": data.billing_phone,
        "email": data.billing_email,
        "city": data.billing_city,
        "street": data.billing_address,
        "state": data.billing_state,
        "country": data.billing_country,
    }

    payment_token = await paymob.get_payment_key(
        order_id=paymob_order["id"],
        amount=order.total_amount,
        billing_data=billing_data,
        payment_method=data.payment_method,
    )

    iframe_url = paymob.get_iframe_url(payment_token)

    return {
        "order_id": order.id,
        "paymob_order_id": paymob_order["id"],
        "payment_token": payment_token,
        "iframe_url": iframe_url,
    }


@router.post("/callback")
async def payment_callback(request: Request, db: Session = Depends(get_db)):
    data = await request.json()

    if not paymob.verify_callback(data):
        logger.warning("Invalid Paymob callback HMAC")
        raise HTTPException(status_code=400, detail="Invalid signature")

    success = data.get("success", False)
    paymob_order_id = data.get("order", {}).get("id") or data.get("order_id")

    order = db.query(Order).filter(
        Order.paymob_order_id == str(paymob_order_id)
    ).first()

    if not order:
        logger.warning(f"Order not found for paymob_order_id: {paymob_order_id}")
        return {"status": "ok"}

    if success:
        order.payment_status = "paid"
        order.payment_id = data.get("id", "")
        order.payment_method = "paymob"
        order.status = "confirmed"
    else:
        order.payment_status = "failed"

    db.commit()
    return {"status": "ok"}
