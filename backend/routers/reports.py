from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import get_db
from models.order import Order, OrderItem
from models.product import Product, BranchInventory

router = APIRouter(prefix="/api/reports", tags=["Reports"])


@router.get("/sales/daily")
def daily_sales(days: int = 7, db: Session = Depends(get_db)):
    results = []
    for i in range(days):
        date = (datetime.utcnow() - timedelta(days=i)).date()
        start = datetime.combine(date, datetime.min.time())
        end = datetime.combine(date, datetime.max.time())
        orders = db.query(Order).filter(
            Order.created_at >= start,
            Order.created_at <= end,
            Order.status != "cancelled",
        ).all()
        total = sum(o.total_amount for o in orders)
        count = len(orders)
        results.append({
            "date": date.isoformat(),
            "total_sales": round(total, 2),
            "order_count": count,
        })
    return list(reversed(results))


@router.get("/sales/monthly")
def monthly_sales(months: int = 6, db: Session = Depends(get_db)):
    results = []
    now = datetime.utcnow()
    for i in range(months):
        d = now - timedelta(days=30 * i)
        start = d.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        if d.month == 12:
            end = start.replace(year=start.year + 1, month=1)
        else:
            end = start.replace(month=start.month + 1)
        orders = db.query(Order).filter(
            Order.created_at >= start,
            Order.created_at < end,
            Order.status != "cancelled",
        ).all()
        total = sum(o.total_amount for o in orders)
        count = len(orders)
        results.append({
            "month": start.strftime("%Y-%m"),
            "total_sales": round(total, 2),
            "order_count": count,
        })
    return list(reversed(results))


@router.get("/products/top")
def top_products(limit: int = 10, db: Session = Depends(get_db)):
    items = (
        db.query(
            OrderItem.product_name,
            func.sum(OrderItem.quantity).label("total_qty"),
            func.sum(OrderItem.total_price).label("total_revenue"),
        )
        .join(Order, OrderItem.order_id == Order.id)
        .filter(Order.status != "cancelled")
        .group_by(OrderItem.product_name)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "product_name": name,
            "total_quantity": float(qty or 0),
            "total_revenue": round(float(revenue or 0), 2),
        }
        for name, qty, revenue in items
    ]


@router.get("/branches/performance")
def branch_performance(db: Session = Depends(get_db)):
    from models.product import Branch
    branches = db.query(Branch).filter(Branch.is_active == True).all()
    results = []
    for b in branches:
        orders = db.query(Order).filter(
            Order.branch_id == b.id,
            Order.status != "cancelled",
        ).all()
        total = sum(o.total_amount for o in orders)
        results.append({
            "branch_id": b.id,
            "branch_name": b.name_ar or b.name,
            "total_sales": round(total, 2),
            "order_count": len(orders),
        })
    return sorted(results, key=lambda x: x["total_sales"], reverse=True)


@router.get("/overview")
def overview(db: Session = Depends(get_db)):
    now = datetime.utcnow()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = today_start.replace(day=1)

    today_orders = db.query(Order).filter(
        Order.created_at >= today_start, Order.status != "cancelled"
    ).all()
    month_orders = db.query(Order).filter(
        Order.created_at >= month_start, Order.status != "cancelled"
    ).all()

    total_products = db.query(Product).filter(Product.is_active == True).count()
    low_stock = db.query(BranchInventory).filter(
        BranchInventory.available_quantity <= 5,
        BranchInventory.available_quantity > 0,
    ).count()

    return {
        "today_sales": round(sum(o.total_amount for o in today_orders), 2),
        "today_orders": len(today_orders),
        "month_sales": round(sum(o.total_amount for o in month_orders), 2),
        "month_orders": len(month_orders),
        "total_products": total_products,
        "low_stock_items": low_stock,
    }
