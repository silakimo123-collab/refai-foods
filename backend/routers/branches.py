from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models.product import Branch, BranchInventory
from services.cache import cache_get, cache_set

router = APIRouter(prefix="/api/branches", tags=["Branches"])


@router.get("")
def list_branches(db: Session = Depends(get_db)):
    cached = cache_get("branches_all")
    if cached is not None:
        return cached

    branches = db.query(Branch).filter(Branch.is_active == True).all()
    result = []
    for b in branches:
        inv_count = db.query(BranchInventory).filter(
            BranchInventory.branch_id == b.id
        ).count()
        result.append({
            "id": b.id,
            "name": b.name,
            "name_ar": b.name_ar,
            "address": b.address,
            "city": b.city,
            "phone": b.phone,
            "latitude": b.latitude,
            "longitude": b.longitude,
            "products_count": inv_count,
        })

    cache_set("branches_all", result)
    return result


@router.get("/{branch_id}")
def get_branch(branch_id: int, db: Session = Depends(get_db)):
    b = db.query(Branch).filter(Branch.id == branch_id, Branch.is_active == True).first()
    if not b:
        raise HTTPException(status_code=404, detail="Branch not found")

    inventories = db.query(BranchInventory).filter(
        BranchInventory.branch_id == b.id
    ).all()
    stock = []
    for inv in inventories:
        stock.append({
            "product_id": inv.product.id,
            "product_name": inv.product.name,
            "product_name_ar": inv.product.name_ar,
            "item_no": inv.product.item_no,
            "quantity": inv.available_quantity,
            "price": inv.product.price,
            "last_synced": inv.last_synced.isoformat() if inv.last_synced else None,
        })

    return {
        "id": b.id,
        "name": b.name,
        "name_ar": b.name_ar,
        "address": b.address,
        "city": b.city,
        "phone": b.phone,
        "latitude": b.latitude,
        "longitude": b.longitude,
        "inventory": stock,
    }


@router.get("/{branch_id}/inventory")
def get_branch_inventory(branch_id: int, db: Session = Depends(get_db)):
    b = db.query(Branch).filter(Branch.id == branch_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Branch not found")

    inventories = db.query(BranchInventory).filter(
        BranchInventory.branch_id == branch_id
    ).all()

    return [
        {
            "product_id": inv.product.id,
            "product_name": inv.product.name,
            "product_name_ar": inv.product.name_ar,
            "item_no": inv.product.item_no,
            "quantity": inv.available_quantity,
            "reserved": inv.reserved_quantity,
            "total": inv.quantity,
            "price": inv.product.price,
            "last_synced": inv.last_synced.isoformat() if inv.last_synced else None,
        }
        for inv in inventories
    ]
