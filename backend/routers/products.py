from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
from models.product import Product, BranchInventory
from services.cache import cache_get, cache_set

router = APIRouter(prefix="/api/products", tags=["Products"])


@router.get("")
def list_products(
    category: str = Query(None),
    search: str = Query(None),
    available_only: bool = Query(False),
    branch_id: int = Query(None),
    db: Session = Depends(get_db),
):
    cache_key = f"products:{category}:{search}:{available_only}:{branch_id}"
    cached = cache_get(cache_key)
    if cached is not None:
        return cached

    q = db.query(Product).filter(Product.is_active == True)

    if category:
        q = q.filter(Product.category == category)
    if search:
        q = q.filter(Product.name.ilike(f"%{search}%"))

    products = q.all()
    result = []

    for p in products:
        item = {
            "id": p.id,
            "item_no": p.item_no,
            "name": p.name,
            "name_ar": p.name_ar,
            "description": p.description,
            "description_ar": p.description_ar,
            "category": p.category,
            "category_ar": p.category_ar,
            "price": p.price,
            "image_url": p.image_url,
            "unit_of_measure": p.unit_of_measure,
        }

        if branch_id:
            inv = db.query(BranchInventory).filter(
                BranchInventory.product_id == p.id,
                BranchInventory.branch_id == branch_id,
            ).first()
            item["quantity"] = inv.available_quantity if inv else 0
            item["in_stock"] = (inv.available_quantity > 0) if inv else False
        else:
            inventories = db.query(BranchInventory).filter(
                BranchInventory.product_id == p.id
            ).all()
            total = sum(i.available_quantity for i in inventories)
            item["total_quantity"] = total
            item["in_stock"] = total > 0

        result.append(item)

    if available_only:
        result = [r for r in result if r.get("in_stock")]

    cache_set(cache_key, result)
    return result


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    categories = (
        db.query(Product.category, Product.category_ar)
        .filter(Product.is_active == True, Product.category != "")
        .distinct()
        .all()
    )
    return [{"name": c[0], "name_ar": c[1]} for c in categories]


@router.get("/{product_id}")
def get_product(product_id: int, db: Session = Depends(get_db)):
    p = db.query(Product).filter(Product.id == product_id, Product.is_active == True).first()
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")

    inventories = db.query(BranchInventory).filter(
        BranchInventory.product_id == p.id
    ).all()
    branches_stock = []
    for inv in inventories:
        branches_stock.append({
            "branch_id": inv.branch.id,
            "branch_name": inv.branch.name,
            "branch_name_ar": inv.branch.name_ar,
            "quantity": inv.available_quantity,
            "last_synced": inv.last_synced.isoformat() if inv.last_synced else None,
        })

    return {
        "id": p.id,
        "item_no": p.item_no,
        "name": p.name,
        "name_ar": p.name_ar,
        "description": p.description,
        "description_ar": p.description_ar,
        "category": p.category,
        "category_ar": p.category_ar,
        "price": p.price,
        "image_url": p.image_url,
        "unit_of_measure": p.unit_of_measure,
        "branches_stock": branches_stock,
    }
