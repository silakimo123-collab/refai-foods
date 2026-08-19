from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from database import get_db
from models.review import ProductReview
from models.product import Product

router = APIRouter(prefix="/api/reviews", tags=["Reviews"])


class ReviewCreate(BaseModel):
    product_id: int
    customer_name: str
    customer_phone: str = ""
    rating: int
    comment: str = ""


@router.post("")
def create_review(data: ReviewCreate, db: Session = Depends(get_db)):
    if not 1 <= data.rating <= 5:
        raise HTTPException(status_code=400, detail="Rating must be between 1 and 5")

    review = ProductReview(
        product_id=data.product_id,
        customer_name=data.customer_name,
        customer_phone=data.customer_phone,
        rating=data.rating,
        comment=data.comment,
    )
    db.add(review)
    db.commit()
    return {"message": "Review submitted successfully", "id": review.id}


@router.get("/all")
def list_all_reviews(db: Session = Depends(get_db)):
    reviews = (
        db.query(ProductReview)
        .order_by(ProductReview.created_at.desc())
        .all()
    )
    result = []
    for r in reviews:
        product = db.query(Product).filter(Product.id == r.product_id).first()
        result.append({
            "id": r.id,
            "product_id": r.product_id,
            "product_name": product.name if product else "Unknown",
            "customer_name": r.customer_name,
            "customer_phone": r.customer_phone,
            "rating": r.rating,
            "comment": r.comment,
            "is_approved": r.is_approved,
            "created_at": r.created_at.isoformat(),
        })
    return result


@router.get("/product/{product_id}")
def get_product_reviews(product_id: int, db: Session = Depends(get_db)):
    reviews = (
        db.query(ProductReview)
        .filter(ProductReview.product_id == product_id, ProductReview.is_approved == True)
        .order_by(ProductReview.created_at.desc())
        .all()
    )

    avg = (
        db.query(ProductReview.rating)
        .filter(ProductReview.product_id == product_id, ProductReview.is_approved == True)
        .all()
    )
    avg_rating = sum(r[0] for r in avg) / len(avg) if avg else 0

    return {
        "average_rating": round(avg_rating, 1),
        "total_reviews": len(reviews),
        "reviews": [
            {
                "id": r.id,
                "customer_name": r.customer_name,
                "rating": r.rating,
                "comment": r.comment,
                "created_at": r.created_at.isoformat(),
            }
            for r in reviews
        ],
    }
