import io
from fastapi import APIRouter, Depends, HTTPException, Header, File, UploadFile
from fastapi.responses import JSONResponse, StreamingResponse
from typing import Optional, List
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime
from openpyxl import Workbook, load_workbook

from database import get_db
from models.user import User
from models.order import Order, OrderItem
from models.product import Branch, Product, BranchInventory
from models.review import ProductReview
from models.news import NewsOffer
from models.customer import Customer
from models.category import Category
from routers.auth import verify_token
from services.inventory_sync import full_sync
from routers.orders import restore_inventory
from services.cache import cache_clear
from models.activity_log import ActivityLog


def log_action(db, action, details=""):
    log = ActivityLog(action=action, details=details, admin_user="admin")
    db.add(log)
    db.commit()


# ─── Pydantic Schemas ───────────────────────────────────────────────

class ProductCreate(BaseModel):
    item_no: str
    name: str
    name_ar: str = ""
    description: str = ""
    description_ar: str = ""
    category: str = ""
    category_ar: str = ""
    price: float = 0.0
    image_url: str = ""
    unit_of_measure: str = "PCS"


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    name_ar: Optional[str] = None
    description: Optional[str] = None
    description_ar: Optional[str] = None
    category: Optional[str] = None
    category_ar: Optional[str] = None
    price: Optional[float] = None
    image_url: Optional[str] = None
    unit_of_measure: Optional[str] = None
    is_active: Optional[bool] = None


class BranchCreate(BaseModel):
    name: str
    name_ar: str
    address: str = ""
    city: str = ""
    phone: str = ""
    latitude: float = 0.0
    longitude: float = 0.0


class BranchUpdate(BaseModel):
    name: Optional[str] = None
    name_ar: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    phone: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_active: Optional[bool] = None


class NewsUpdate(BaseModel):
    title: Optional[str] = None
    title_ar: Optional[str] = None
    content: Optional[str] = None
    content_ar: Optional[str] = None
    image_url: Optional[str] = None
    type: Optional[str] = None
    discount_percent: Optional[int] = None
    is_active: Optional[bool] = None


class InventoryUpdate(BaseModel):
    branch_id: int
    product_id: int
    quantity: int


class CategoryCreate(BaseModel):
    name: str
    name_ar: str = ""
    sort_order: int = 0


class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    name_ar: Optional[str] = None
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None


# ─── Router & Auth ──────────────────────────────────────────────────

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


# ─── 1. Dashboard ───────────────────────────────────────────────────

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


# ─── 2. Sync ────────────────────────────────────────────────────────

@router.post("/sync")
async def trigger_sync(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    results = await full_sync(db)
    cache_clear()
    return {"message": "Sync completed", "results": results}


# ─── 2b. List All Orders (Admin) ────────────────────────────────────

@router.get("/orders")
def list_orders(status: Optional[str] = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Order)
    if status:
        q = q.filter(Order.status == status)
    orders = q.order_by(Order.created_at.desc()).limit(200).all()
    return [{
        "id": o.id, "order_number": o.order_number, "customer_name": o.customer_name,
        "customer_phone": o.customer_phone, "customer_address": o.customer_address,
        "total_amount": o.total_amount, "status": o.status, "payment_method": o.payment_method,
        "payment_status": o.payment_status, "notes": o.notes, "created_at": str(o.created_at)
    } for o in orders]

# ─── 3. Update Order Status ─────────────────────────────────────────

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
    order.updated_at = datetime.utcnow()
    if status == "cancelled" and order.branch_id:
        restore_inventory(db, order)
    db.commit()
    return {"message": "Status updated", "order_number": order.order_number, "status": status}


# ─── 4. Delete Order ────────────────────────────────────────────────

@router.delete("/orders/{order_id}")
def delete_order(
    order_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    db.query(OrderItem).filter(OrderItem.order_id == order_id).delete()
    db.delete(order)
    db.commit()
    return {"message": "Order deleted"}


# ─── 5. Get Order Details ───────────────────────────────────────────

@router.get("/orders/{order_id}")
def get_order(
    order_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    items = db.query(OrderItem).filter(OrderItem.order_id == order_id).all()
    return {
        "id": order.id,
        "order_number": order.order_number,
        "customer_name": order.customer_name,
        "customer_phone": order.customer_phone,
        "customer_address": order.customer_address,
        "branch_id": order.branch_id,
        "total_amount": order.total_amount,
        "status": order.status,
        "payment_method": order.payment_method,
        "payment_status": order.payment_status,
        "notes": order.notes,
        "created_at": order.created_at.isoformat(),
        "updated_at": order.updated_at.isoformat() if order.updated_at else None,
        "items": [
            {
                "id": item.id,
                "product_id": item.product_id,
                "product_name": item.product_name,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "total_price": item.total_price,
            }
            for item in items
        ],
    }


# ─── 6. Create Product ──────────────────────────────────────────────

@router.post("/products")
def create_product(
    body: ProductCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.query(Product).filter(Product.item_no == body.item_no).first()
    if existing:
        raise HTTPException(status_code=400, detail="Product with this item_no already exists")
    product = Product(
        item_no=body.item_no,
        name=body.name,
        name_ar=body.name_ar,
        description=body.description,
        description_ar=body.description_ar,
        category=body.category,
        category_ar=body.category_ar,
        price=body.price,
        image_url=body.image_url,
        unit_of_measure=body.unit_of_measure,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return {"id": product.id, "item_no": product.item_no, "message": "Product created"}


# ─── 7. Update Product ──────────────────────────────────────────────

@router.put("/products/{product_id}")
def update_product(
    product_id: int,
    body: ProductUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(product, field, value)
    db.commit()
    return {"message": "Product updated"}


# ─── 8. Soft Delete Product ─────────────────────────────────────────

@router.delete("/products/{product_id}")
def delete_product(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.is_active = False
    db.commit()
    return {"message": "Product deactivated"}


# ─── 9. Create Branch ───────────────────────────────────────────────

@router.post("/branches")
def create_branch(
    body: BranchCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    branch = Branch(
        name=body.name,
        name_ar=body.name_ar,
        address=body.address,
        city=body.city,
        phone=body.phone,
        latitude=body.latitude,
        longitude=body.longitude,
    )
    db.add(branch)
    db.commit()
    db.refresh(branch)
    return {"id": branch.id, "name": branch.name, "message": "Branch created"}


# ─── 10. Update Branch ──────────────────────────────────────────────

@router.put("/branches/{branch_id}")
def update_branch(
    branch_id: int,
    body: BranchUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    branch = db.query(Branch).filter(Branch.id == branch_id).first()
    if not branch:
        raise HTTPException(status_code=404, detail="Branch not found")
    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(branch, field, value)
    db.commit()
    return {"message": "Branch updated"}


# ─── 11. Soft Delete Branch ─────────────────────────────────────────

@router.delete("/branches/{branch_id}")
def delete_branch(
    branch_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    branch = db.query(Branch).filter(Branch.id == branch_id).first()
    if not branch:
        raise HTTPException(status_code=404, detail="Branch not found")
    branch.is_active = False
    db.commit()
    return {"message": "Branch deactivated"}


# ─── 12. List All Reviews ───────────────────────────────────────────

@router.get("/reviews")
def list_reviews(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reviews = (
        db.query(ProductReview, Product.name)
        .join(Product, ProductReview.product_id == Product.id)
        .order_by(ProductReview.created_at.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "product_id": r.product_id,
            "product_name": pname,
            "customer_name": r.customer_name,
            "customer_phone": r.customer_phone,
            "rating": r.rating,
            "comment": r.comment,
            "is_approved": r.is_approved,
            "created_at": r.created_at.isoformat(),
        }
        for r, pname in reviews
    ]


# ─── 13. Approve Review ─────────────────────────────────────────────

@router.put("/reviews/{review_id}/approve")
def approve_review(
    review_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = db.query(ProductReview).filter(ProductReview.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    review.is_approved = True
    db.commit()
    return {"message": "Review approved"}


# ─── 14. Delete Review ──────────────────────────────────────────────

@router.delete("/reviews/{review_id}")
def delete_review(
    review_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = db.query(ProductReview).filter(ProductReview.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    db.delete(review)
    db.commit()
    return {"message": "Review deleted"}


# ─── 15. Update News/Offer ──────────────────────────────────────────

@router.put("/news/{news_id}")
def update_news(
    news_id: int,
    body: NewsUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    news = db.query(NewsOffer).filter(NewsOffer.id == news_id).first()
    if not news:
        raise HTTPException(status_code=404, detail="News/Offer not found")
    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(news, field, value)
    db.commit()
    return {"message": "News/Offer updated"}


# ─── 16. List Customers ─────────────────────────────────────────────

@router.get("/customers")
def list_customers(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    customers = (
        db.query(
            Customer,
            func.count(Order.id).label("order_count"),
        )
        .outerjoin(Order, Order.customer_phone == Customer.phone)
        .group_by(Customer.id)
        .order_by(Customer.created_at.desc())
        .all()
    )
    return [
        {
            "id": c.id,
            "name": c.name,
            "phone": c.phone,
            "is_active": c.is_active,
            "created_at": c.created_at.isoformat(),
            "order_count": count,
        }
        for c, count in customers
    ]


# ─── 17. Soft Delete Customer ───────────────────────────────────────

@router.delete("/customers/{customer_id}")
def delete_customer(
    customer_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    customer.is_active = False
    db.commit()
    return {"message": "Customer deactivated"}


# ─── 18. List Categories ────────────────────────────────────────────

@router.get("/categories")
def list_categories(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    categories = (
        db.query(
            Product.category,
            func.count(Product.id).label("product_count"),
        )
        .filter(Product.is_active == True, Product.category != "")
        .group_by(Product.category)
        .order_by(Product.category)
        .all()
    )
    return [
        {"category": cat, "product_count": count}
        for cat, count in categories
    ]


# ─── 19. Create/Update Inventory ────────────────────────────────────

@router.post("/inventory")
def upsert_inventory(
    body: InventoryUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    branch = db.query(Branch).filter(Branch.id == body.branch_id).first()
    if not branch:
        raise HTTPException(status_code=404, detail="Branch not found")
    product = db.query(Product).filter(Product.id == body.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    inv = (
        db.query(BranchInventory)
        .filter(
            BranchInventory.branch_id == body.branch_id,
            BranchInventory.product_id == body.product_id,
        )
        .first()
    )

    if inv:
        inv.quantity = body.quantity
        inv.available_quantity = body.quantity - inv.reserved_quantity
        inv.last_synced = datetime.utcnow()
    else:
        inv = BranchInventory(
            branch_id=body.branch_id,
            product_id=body.product_id,
            quantity=body.quantity,
            reserved_quantity=0,
            available_quantity=body.quantity,
            last_synced=datetime.utcnow(),
        )
        db.add(inv)

    db.commit()
    db.refresh(inv)
    return {
        "id": inv.id,
        "branch_id": inv.branch_id,
        "product_id": inv.product_id,
        "quantity": inv.quantity,
        "available_quantity": inv.available_quantity,
        "message": "Inventory updated",
    }


# ─── 20. List Admin Categories ──────────────────────────────────────

@router.get("/categories/list")
def list_admin_categories(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cats = db.query(Category).order_by(Category.sort_order, Category.name).all()
    return [{"id": c.id, "name": c.name, "name_ar": c.name_ar, "sort_order": c.sort_order, "is_active": c.is_active} for c in cats]


# ─── 21. Create Category ───────────────────────────────────────────

@router.post("/categories")
def create_category(body: CategoryCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cat = Category(name=body.name, name_ar=body.name_ar, sort_order=body.sort_order)
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return {"id": cat.id, "message": "Category created"}


# ─── 22. Update Category ───────────────────────────────────────────

@router.put("/categories/{cat_id}")
def update_category(cat_id: int, body: CategoryUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cat = db.query(Category).filter(Category.id == cat_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(cat, field, value)
    db.commit()
    return {"message": "Category updated"}


# ─── 23. Delete Category ───────────────────────────────────────────

@router.delete("/categories/{cat_id}")
def delete_category(cat_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cat = db.query(Category).filter(Category.id == cat_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    db.delete(cat)
    db.commit()
    return {"message": "Category deleted"}


# ─── 24. Export Orders to Excel ─────────────────────────────────────

@router.get("/export/orders")
def export_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    wb = Workbook()
    ws = wb.active
    ws.title = "الطلبات"
    ws.append(["رقم الطلب", "العميل", "الهاتف", "العنوان", "المبلغ", "الحالة", "طريقة الدفع", "ملاحظات", "التاريخ"])
    orders = db.query(Order).order_by(Order.created_at.desc()).all()
    status_map = {"pending": "معلق", "confirmed": "مؤكد", "preparing": "قيد التحضير", "ready": "جاهز", "delivered": "تم التوصيل", "cancelled": "ملغي"}
    for o in orders:
        ws.append([o.order_number, o.customer_name, o.customer_phone, o.customer_address, o.total_amount, status_map.get(o.status, o.status), o.payment_method, o.notes, str(o.created_at)])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": "attachment; filename=orders.xlsx"})


# ─── 25. Export Products to Excel ───────────────────────────────────

@router.get("/export/products")
def export_products(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    wb = Workbook()
    ws = wb.active
    ws.title = "المنتجات"
    ws.append(["كود الصنف", "الاسم عربي", "الاسم إنجليزي", "القسم عربي", "القسم إنجليزي", "السعر", "الحالة"])
    products = db.query(Product).order_by(Product.category, Product.name).all()
    for p in products:
        ws.append([p.item_no, p.name_ar, p.name, p.category_ar, p.category, p.price, "نشط" if p.is_active else "غير نشط"])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": "attachment; filename=products.xlsx"})


# ─── 26. Export Customers to Excel ──────────────────────────────────

@router.get("/export/customers")
def export_customers(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    wb = Workbook()
    ws = wb.active
    ws.title = "الزبائن"
    ws.append(["الاسم", "الهاتف", "الحالة", "عدد الطلبات", "تاريخ التسجيل"])
    customers = (
        db.query(Customer, func.count(Order.id))
        .outerjoin(Order, Order.customer_phone == Customer.phone)
        .group_by(Customer.id)
        .order_by(Customer.created_at.desc())
        .all()
    )
    for c, count in customers:
        ws.append([c.name, c.phone, "نشط" if c.is_active else "غير نشط", count, str(c.created_at)])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": "attachment; filename=customers.xlsx"})


# ─── 27. Import Products from Excel ─────────────────────────────────

@router.post("/import/products")
def import_products(file: UploadFile = File(...), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="File must be .xlsx or .xls")
    contents = file.file.read()
    wb = load_workbook(io.BytesIO(contents))
    ws = wb.active
    rows = list(ws.iter_rows(min_row=2, values_only=True))
    created = 0
    updated = 0
    errors = []
    for i, row in enumerate(rows, start=2):
        if not row or not row[0]:
            continue
        item_no = str(row[0]).strip()
        name_ar = str(row[1]).strip() if len(row) > 1 and row[1] else ""
        name = str(row[2]).strip() if len(row) > 2 and row[2] else ""
        cat_ar = str(row[3]).strip() if len(row) > 3 and row[3] else ""
        cat = str(row[4]).strip() if len(row) > 4 and row[4] else ""
        price = float(row[5]) if len(row) > 5 and row[5] else 0.0
        existing = db.query(Product).filter(Product.item_no == item_no).first()
        if existing:
            existing.name_ar = name_ar or existing.name_ar
            existing.name = name or existing.name
            existing.category_ar = cat_ar or existing.category_ar
            existing.category = cat or existing.category
            existing.price = price if price > 0 else existing.price
            updated += 1
        else:
            p = Product(item_no=item_no, name=name or name_ar, name_ar=name_ar, category=cat, category_ar=cat_ar, price=price)
            db.add(p)
            created += 1
    db.commit()
    return {"created": created, "updated": updated, "total_rows": len(rows), "message": f"تم استيراد {created} منتج جديد وتحديث {updated} منتج"}


# ─── 28. Activity Log ──────────────────────────────────────────────
@router.get("/activity-log")
def get_activity_log(limit: int = 50, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    logs = db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(limit).all()
    return [{"id": l.id, "action": l.action, "details": l.details, "admin_user": l.admin_user, "created_at": str(l.created_at)} for l in logs]

@router.post("/activity-log")
def create_activity_log(action: str, details: str = "", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    log = ActivityLog(action=action, details=details, admin_user=user.username)
    db.add(log)
    db.commit()
    return {"message": "Logged"}

# ─── 29. Low Stock Products ────────────────────────────────────────
@router.get("/low-stock")
def get_low_stock(threshold: int = 10, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    low_stock_products = (
        db.query(Product, BranchInventory.quantity, Branch.name_ar.label("branch_name"))
        .join(BranchInventory, BranchInventory.product_id == Product.id)
        .join(Branch, Branch.id == BranchInventory.branch_id)
        .filter(BranchInventory.quantity <= threshold, Product.is_active == True)
        .order_by(BranchInventory.quantity.asc())
        .limit(50)
        .all()
    )
    return [{
        "product_id": p.id, "item_no": p.item_no, "product_name": p.name_ar or p.name,
        "branch_name": branch_name, "quantity": q
    } for p, q, branch_name in low_stock_products]

# ─── 30. Sales Chart Data ──────────────────────────────────────────
@router.get("/sales-chart")
def get_sales_chart(days: int = 7, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from datetime import timedelta
    now = datetime.utcnow()
    results = []
    for i in range(days - 1, -1, -1):
        day_start = (now - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day_start + timedelta(days=1)
        day_orders = db.query(func.sum(Order.total_amount), func.count(Order.id)).filter(
            Order.created_at >= day_start, Order.created_at < day_end
        ).first()
        results.append({
            "date": day_start.strftime("%m/%d"),
            "date_ar": day_start.strftime("%Y-%m-%d"),
            "sales": float(day_orders[0] or 0),
            "orders": int(day_orders[1] or 0)
        })
    max_sales = max([r["sales"] for r in results] or [1])
    for r in results:
        r["percentage"] = round((r["sales"] / max_sales * 100) if max_sales > 0 else 0)
    return results

# ─── 31. System Info ───────────────────────────────────────────────
@router.get("/system-info")
def get_system_info(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    import platform
    total_products = db.query(func.count(Product.id)).scalar() or 0
    active_products = db.query(func.count(Product.id)).filter(Product.is_active == True).scalar() or 0
    total_branches = db.query(func.count(Branch.id)).scalar() or 0
    active_branches = db.query(func.count(Branch.id)).filter(Branch.is_active == True).scalar() or 0
    total_orders = db.query(func.count(Order.id)).scalar() or 0
    total_customers = db.query(func.count(Customer.id)).scalar() or 0
    total_reviews = db.query(func.count(ProductReview.id)).scalar() or 0
    return {
        "python_version": platform.python_version(),
        "platform": platform.system(),
        "database": "SQLite",
        "total_products": total_products,
        "active_products": active_products,
        "total_branches": total_branches,
        "active_branches": active_branches,
        "total_orders": total_orders,
        "total_customers": total_customers,
        "total_reviews": total_reviews,
    }
