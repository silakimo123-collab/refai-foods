from fastapi import APIRouter, Depends, HTTPException, Header
from typing import Optional
from sqlalchemy.orm import Session
from database import get_db
from models.user import User
from models.order import Order
from models.product import Branch, Product, BranchInventory
from routers.auth import verify_token
from services.inventory_sync import full_sync
from services.cache import cache_clear

router = APIRouter(prefix="/api/admin", tags=["Admin"])


def get_current_user(authorization: Optional[str] = Header(None), db: Session = Depends(get_db)):
    if not authorization:
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.replace("Bearer ", "")
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = db.query(User).filter(User.username == payload.get("sub")).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


@router.get("/dashboard")
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    total_orders = db.query(Order).count()
    pending_orders = db.query(Order).filter(Order.status == "pending").count()
    total_products = db.query(Product).filter(Product.is_active == True).count()
    total_branches = db.query(Branch).filter(Branch.is_active == True).count()

    recent_orders = (
        db.query(Order)
        .order_by(Order.created_at.desc())
        .limit(10)
        .all()
    )

    low_stock = (
        db.query(BranchInventory)
        .filter(BranchInventory.available_quantity <= 5, BranchInventory.available_quantity > 0)
        .all()
    )

    out_of_stock = (
        db.query(BranchInventory)
        .filter(BranchInventory.available_quantity == 0)
        .all()
    )

    return {
        "total_orders": total_orders,
        "pending_orders": pending_orders,
        "total_products": total_products,
        "total_branches": total_branches,
        "recent_orders": [
            {
                "id": o.id,
                "order_number": o.order_number,
                "customer_name": o.customer_name,
                "total_amount": o.total_amount,
                "status": o.status,
                "created_at": o.created_at.isoformat(),
            }
            for o in recent_orders
        ],
        "low_stock_count": len(low_stock),
        "out_of_stock_count": len(out_of_stock),
    }


@router.post("/sync")
async def trigger_sync(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    results = await full_sync(db)
    cache_clear()
    return {"message": "Sync completed", "results": results}


@router.put("/orders/{order_id}/status")
def update_order_status(
    order_id: int,
    status: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    valid_statuses = ["pending", "confirmed", "preparing", "ready", "delivered", "cancelled"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    order.status = status
    db.commit()
    return {"message": "Status updated", "order_number": order.order_number, "status": status}


@router.post("/branches")
def create_branch(
    name: str,
    name_ar: str,
    address: str = "",
    city: str = "",
    phone: str = "",
    ls_central_store_code: str = "",
    bc_location_code: str = "",
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    branch = Branch(
        name=name,
        name_ar=name_ar,
        address=address,
        city=city,
        phone=phone,
        ls_central_store_code=ls_central_store_code,
        bc_location_code=bc_location_code,
    )
    db.add(branch)
    db.commit()
    db.refresh(branch)
    return {"id": branch.id, "name": branch.name, "message": "Branch created"}


@router.put("/products/{product_id}")
def update_product(
    product_id: int,
    name: str = None,
    name_ar: str = None,
    price: float = None,
    category: str = None,
    image_url: str = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    if name is not None:
        product.name = name
    if name_ar is not None:
        product.name_ar = name_ar
    if price is not None:
        product.price = price
    if category is not None:
        product.category = category
    if image_url is not None:
        product.image_url = image_url
    db.commit()
    return {"message": "Product updated"}
