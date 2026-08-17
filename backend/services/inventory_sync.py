import logging
from datetime import datetime
from sqlalchemy.orm import Session
from models.product import Product, Branch, BranchInventory
from services.ls_central import ls_central
from services.business_central import business_central

logger = logging.getLogger(__name__)


async def sync_items_from_ls_central(db: Session):
    items = await ls_central.get_all_items()
    synced = 0
    for item in items:
        item_no = item.get("no", "")
        if not item_no:
            continue
        existing = db.query(Product).filter(Product.item_no == item_no).first()
        if existing:
            existing.name = item.get("description", existing.name)
            existing.unit_of_measure = item.get("baseUnitOfMeasure", existing.unit_of_measure)
            existing.price = float(item.get("unitPrice", existing.price))
        else:
            product = Product(
                item_no=item_no,
                name=item.get("description", ""),
                unit_of_measure=item.get("baseUnitOfMeasure", "PCS"),
                price=float(item.get("unitPrice", 0)),
            )
            db.add(product)
        synced += 1
    db.commit()
    logger.info(f"LS Central: synced {synced} items")
    return synced


async def sync_items_from_bc(db: Session):
    items = await business_central.get_all_items()
    synced = 0
    for item in items:
        item_no = item.get("number", "")
        if not item_no:
            continue
        existing = db.query(Product).filter(Product.item_no == item_no).first()
        if existing:
            existing.name = item.get("displayName", existing.name)
            existing.unit_of_measure = item.get("baseUnitOfMeasure", existing.unit_of_measure)
        else:
            product = Product(
                item_no=item_no,
                name=item.get("displayName", ""),
                unit_of_measure=item.get("baseUnitOfMeasure", "PCS"),
            )
            db.add(product)
        synced += 1
    db.commit()
    logger.info(f"BC: synced {synced} items")
    return synced


async def sync_inventory_from_ls_central(db: Session):
    inventory_data = await ls_central.get_all_inventory()
    synced = 0
    for inv in inventory_data:
        item_no = inv.get("itemNo", "")
        location = inv.get("locationCode", "")
        product = db.query(Product).filter(Product.item_no == item_no).first()
        branch = db.query(Branch).filter(Branch.ls_central_store_code == location).first()
        if not product or not branch:
            continue
        existing = db.query(BranchInventory).filter(
            BranchInventory.branch_id == branch.id,
            BranchInventory.product_id == product.id,
        ).first()
        qty = float(inv.get("quantityOnHand", 0))
        reserved = float(inv.get("quantityReserved", 0))
        available = float(inv.get("quantityAvailable", 0))
        if existing:
            existing.quantity = qty
            existing.reserved_quantity = reserved
            existing.available_quantity = available
            existing.last_synced = datetime.utcnow()
        else:
            record = BranchInventory(
                branch_id=branch.id,
                product_id=product.id,
                quantity=qty,
                reserved_quantity=reserved,
                available_quantity=available,
                last_synced=datetime.utcnow(),
            )
            db.add(record)
        synced += 1
    db.commit()
    logger.info(f"LS Central inventory: synced {synced} records")
    return synced


async def sync_inventory_from_bc(db: Session):
    inventory_data = await business_central.get_all_inventory()
    synced = 0
    for inv in inventory_data:
        item_no = inv.get("itemNo", "")
        location = inv.get("locationCode", "")
        product = db.query(Product).filter(Product.item_no == item_no).first()
        branch = db.query(Branch).filter(Branch.bc_location_code == location).first()
        if not product or not branch:
            continue
        existing = db.query(BranchInventory).filter(
            BranchInventory.branch_id == branch.id,
            BranchInventory.product_id == product.id,
        ).first()
        qty = float(inv.get("quantityOnHand", 0))
        reserved = float(inv.get("quantityReserved", 0))
        available = float(inv.get("quantityAvailable", 0))
        if existing:
            existing.quantity = qty
            existing.reserved_quantity = reserved
            existing.available_quantity = available
            existing.last_synced = datetime.utcnow()
        else:
            record = BranchInventory(
                branch_id=branch.id,
                product_id=product.id,
                quantity=qty,
                reserved_quantity=reserved,
                available_quantity=available,
                last_synced=datetime.utcnow(),
            )
            db.add(record)
        synced += 1
    db.commit()
    logger.info(f"BC inventory: synced {synced} records")
    return synced


async def full_sync(db: Session) -> dict:
    results = {}
    try:
        results["ls_items"] = await sync_items_from_ls_central(db)
    except Exception as e:
        logger.error(f"LS items sync failed: {e}")
        results["ls_items_error"] = str(e)

    try:
        results["bc_items"] = await sync_items_from_bc(db)
    except Exception as e:
        logger.error(f"BC items sync failed: {e}")
        results["bc_items_error"] = str(e)

    try:
        results["ls_inventory"] = await sync_inventory_from_ls_central(db)
    except Exception as e:
        logger.error(f"LS inventory sync failed: {e}")
        results["ls_inventory_error"] = str(e)

    try:
        results["bc_inventory"] = await sync_inventory_from_bc(db)
    except Exception as e:
        logger.error(f"BC inventory sync failed: {e}")
        results["bc_inventory_error"] = str(e)

    return results
