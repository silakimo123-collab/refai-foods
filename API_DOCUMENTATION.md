# Refai Foods API Documentation

## Base URL
```
http://localhost:8000
```

## Swagger UI
Open in browser: `http://localhost:8000/docs`

---

## Authentication

### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123"
}
```

**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "user": {
    "id": 1,
    "username": "admin",
    "full_name": "admin",
    "role": "admin"
  }
}
```

---

## Products

### Get All Products
```http
GET /api/products?available_only=true
```

**Response:**
```json
[
  {
    "id": 1,
    "item_no": "SWEET-001",
    "name": "Basbousa",
    "name_ar": "بسبوسة",
    "category": "Oriental Sweets",
    "category_ar": "حلويات شرقية",
    "price": 25.00,
    "in_stock": true,
    "total_quantity": 150,
    "average_rating": 4.5,
    "review_count": 12
  }
]
```

**Filter by category:**
```http
GET /api/products?category=Oriental Sweets
```

**Search products:**
```http
GET /api/products?search=بسبوسة
```

**Filter by branch:**
```http
GET /api/products?branch_id=1
```

### Get Product Detail
```http
GET /api/products/1
```

**Response:**
```json
{
  "id": 1,
  "item_no": "SWEET-001",
  "name": "Basbousa",
  "name_ar": "بسبوسة",
  "description": "Traditional Egyptian basbousa",
  "description_ar": "بسبوسة مصرية تقليدية",
  "price": 25.00,
  "in_stock": true,
  "branches_stock": [
    {
      "branch_id": 1,
      "branch_name": "Nasr City",
      "branch_name_ar": "مدينة نصر",
      "quantity": 50,
      "reserved": 5,
      "available": 45
    }
  ]
}
```

### Get Categories
```http
GET /api/products/categories
```

**Response:**
```json
[
  {
    "name": "Oriental Sweets",
    "name_ar": "حلويات شرقية"
  },
  {
    "name": "Cakes",
    "name_ar": "كيك"
  }
]
```

---

## Branches

### Get All Branches
```http
GET /api/branches
```

**Response:**
```json
[
  {
    "id": 1,
    "name": "Nasr City",
    "name_ar": "مدينة نصر",
    "address": "123 Abbas El Akkad St",
    "city": "Cairo",
    "phone": "02123456789",
    "products_count": 45
  }
]
```

### Get Branch Detail
```http
GET /api/branches/1
```

### Get Branch Inventory
```http
GET /api/branches/1/inventory
```

**Response:**
```json
[
  {
    "product_id": 1,
    "product_name": "Basbousa",
    "product_name_ar": "بسبوسة",
    "item_no": "SWEET-001",
    "quantity": 50,
    "reserved": 5,
    "available": 45,
    "last_synced": "2026-08-17T10:30:00"
  }
]
```

---

## Orders

### Create Order
```http
POST /api/orders
Content-Type: application/json

{
  "customer_name": "Ahmed Ali",
  "customer_phone": "01234567890",
  "customer_address": "456 Test Street, Cairo",
  "branch_id": 1,
  "items": [
    {"product_id": 1, "quantity": 2},
    {"product_id": 2, "quantity": 1}
  ],
  "payment_method": "cash",
  "notes": "Please deliver after 6 PM"
}
```

**Response:**
```json
{
  "id": 1,
  "order_number": "ORD-001",
  "customer_name": "Ahmed Ali",
  "customer_phone": "01234567890",
  "total_amount": 75.00,
  "status": "pending",
  "payment_method": "cash",
  "created_at": "2026-08-17T10:30:00"
}
```

### Get All Orders
```http
GET /api/orders?limit=100&status=pending
```

### Get Order by Number
```http
GET /api/orders/ORD-001
```

### Track Order
```http
GET /api/orders/ORD-001
```

**Response includes status history and tracking steps.**

---

## Reviews

### Submit Review
```http
POST /api/reviews
Content-Type: application/json

{
  "product_id": 1,
  "customer_name": "Sara",
  "rating": 5,
  "comment": "Excellent basbousa! Very fresh."
}
```

### Get Product Reviews
```http
GET /api/reviews/product/1
```

**Response:**
```json
{
  "product_id": 1,
  "average_rating": 4.5,
  "total_reviews": 12,
  "reviews": [
    {
      "id": 1,
      "customer_name": "Sara",
      "rating": 5,
      "comment": "Excellent basbousa!",
      "created_at": "2026-08-17T10:30:00"
    }
  ]
}
```

---

## Payments

### Create Payment (Paymob)
```http
POST /api/payments/create
Content-Type: application/json

{
  "order_id": 1,
  "billing_name": "Ahmed Ali",
  "billing_phone": "01234567890",
  "billing_address": "456 Test Street",
  "payment_method": "card"
}
```

**Response:**
```json
{
  "payment_id": "pay_123",
  "iframe_url": "https://accept.paymob.com/api/acceptance/iframes/...",
  "status": "pending"
}
```

### Payment Callback (Webhook)
```http
POST /api/payments/callback
```

---

## Admin Endpoints (Require JWT Token)

**Add header to all admin requests:**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

### Dashboard Stats
```http
GET /api/admin/dashboard
Authorization: Bearer <token>
```

**Response:**
```json
{
  "total_orders": 150,
  "pending_orders": 12,
  "total_products": 45,
  "total_branches": 4,
  "low_stock_count": 8,
  "out_of_stock_count": 3,
  "recent_orders": [...]
}
```

### Update Order Status
```http
PUT /api/admin/orders/1/status?status=confirmed
Authorization: Bearer <token>
```

**Status values:** `pending` → `confirmed` → `preparing` → `ready` → `delivered`

### Trigger Sync
```http
POST /api/admin/sync
Authorization: Bearer <token>
```

---

## News & Offers

### Get Active News
```http
GET /api/news
```

### Create News (Admin)
```http
POST /api/news
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "Summer Sale",
  "title_ar": "عروض الصيف",
  "content": "Up to 30% off",
  "content_ar": "خصم يصل إلى 30%",
  "type": "offer",
  "discount_percent": 30
}
```

---

## Notifications

### Get Notifications
```http
GET /api/notifications
```

### Send Notification (Admin)
```http
POST /api/notifications/admin/send
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "New Offer",
  "title_ar": "عرض جديد",
  "message": "Check out our new products",
  "message_ar": "اكتشف منتجاتنا الجديدة",
  "type": "offer"
}
```

---

## Reports (Admin)

### Daily Sales
```http
GET /api/reports/sales/daily?days=7
Authorization: Bearer <token>
```

### Top Products
```http
GET /api/reports/products/top?limit=5
Authorization: Bearer <token>
```

### Branch Performance
```http
GET /api/reports/branches/performance
Authorization: Bearer <token>
```

### Overview
```http
GET /api/reports/overview
Authorization: Bearer <token>
```

---

## cURL Examples

```bash
# Login
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# Get products
curl http://localhost:8000/api/products

# Create order
curl -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customer_name": "Test",
    "customer_phone": "01234567890",
    "items": [{"product_id": 1, "quantity": 1}],
    "payment_method": "cash"
  }'

# Admin dashboard (with token)
curl -H "Authorization: Bearer <token>" \
  http://localhost:8000/api/admin/dashboard
```
