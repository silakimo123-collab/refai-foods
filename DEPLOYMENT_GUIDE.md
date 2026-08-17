# Refai Foods - Deployment Guide

## Quick Start (Local)

```bash
cd backend
pip install -r requirements.txt
python main.py
```

- Website: http://localhost:8000
- Admin: http://localhost:8000/admin.html
- API Docs: http://localhost:8000/docs

---

## Deploy to Render.com (Free)

### Step 1: Create GitHub Repository
1. Go to https://github.com/new
2. Create repository: `refai-foods`
3. Push your code:
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/refai-foods.git
git push -u origin main
```

### Step 2: Create Render Account
1. Go to https://render.com
2. Sign up with GitHub
3. Click **New +** → **Web Service**

### Step 3: Connect Repository
1. Select your `refai-foods` repository
2. Configure:
   - **Name:** `refai-foods`
   - **Runtime:** Python
   - **Build Command:** `pip install -r backend/requirements.txt`
   - **Start Command:** `python backend/main.py`

### Step 4: Add Environment Variables
Click **Advanced** → **Add Environment Variable**:

| Key | Value |
|-----|-------|
| `SECRET_KEY` | (click Generate) |
| `ALLOWED_ORIGINS` | `*` |

### Step 5: Deploy
Click **Create Web Service**

Wait 2-3 minutes for build to complete.

Your site will be at: `https://refai-foods.onrender.com`

---

## Deploy with Docker

```bash
# Build image
docker build -t refai-foods .

# Run container
docker run -p 8000:8000 -e SECRET_KEY=mysecretkey refai-foods
```

---

## How the API Works

### Frontend → Backend Communication

```
┌─────────────────┐     HTTP Request     ┌─────────────────┐
│   Browser        │ ──────────────────→  │   FastAPI        │
│   (index.html)   │                      │   (main.py)      │
│                  │ ←──────────────────  │                  │
│   JavaScript     │     JSON Response    │   SQLite DB      │
└─────────────────┘                      └─────────────────┘
```

### Example Flow: Creating an Order

1. **Customer** fills form → clicks "Place Order"
2. **JavaScript** sends `POST /api/orders` with order data
3. **FastAPI** receives request, validates data
4. **SQLAlchemy** saves to SQLite database
5. **FastAPI** returns order confirmation as JSON
6. **JavaScript** shows success message

### Example: Login Flow

```
1. User enters username/password
2. JS sends POST /api/auth/login
3. Backend verifies password with bcrypt
4. Backend creates JWT token
5. Token returned to frontend
6. Frontend stores token in localStorage
7. All future admin requests include: Authorization: Bearer <token>
```

---

## Understanding the Endpoints

| Endpoint | Method | Auth | Purpose |
|----------|--------|------|---------|
| `/api/products` | GET | No | List products |
| `/api/products/{id}` | GET | No | Product detail |
| `/api/branches` | GET | No | List branches |
| `/api/orders` | POST | No | Create order |
| `/api/orders/{number}` | GET | No | Track order |
| `/api/reviews` | POST | No | Submit review |
| `/api/auth/login` | POST | No | Login |
| `/api/admin/dashboard` | GET | Yes | Admin stats |
| `/api/admin/orders/{id}/status` | PUT | Yes | Update order |
| `/api/admin/sync` | POST | Yes | Sync ERP data |

---

## Adding Real Products

### Via ERP Sync (Automatic)
If you have LS Central or Business Central:
1. Edit `backend/.env`
2. Add your API credentials
3. The system syncs automatically every 5 minutes

### Via Database (Manual)
```sql
-- Connect to SQLite
sqlite3 backend/halawany.db

-- Insert product
INSERT INTO products (item_no, name, name_ar, category, price, in_stock)
VALUES ('SWEET-001', 'Basbousa', 'بسبوسة', 'Oriental Sweets', 25.00, 1);
```

### Via API (Admin)
```bash
# Login first
TOKEN=$(curl -s -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r '.access_token')

# Create product (if endpoint exists)
curl -X POST http://localhost:8000/api/admin/products \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Basbousa","name_ar":"بسبوسة","price":25}'
```

---

## Branch Access

### Making Website Accessible for Branches

**Option 1: Cloud Deployment (Recommended)**
- Deploy to Render/Railway
- All branches access via internet URL
- Example: `https://refai-foods.onrender.com`

**Option 2: Local Network**
- Run on main computer
- Branches access via local IP
- Example: `http://192.168.1.100:8000`

**Option 3: VPN + Self-Host**
- Set up VPN (e.g., Tailscale)
- Access from anywhere securely

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Port already in use | Change port: `uvicorn main:app --port 8001` |
| Database locked | Stop all instances, delete `*.db-wal` |
| Sync fails | Check `.env` credentials |
| 404 on /admin.html | Check frontend folder path |
| CORS error | Set `ALLOWED_ORIGINS=*` in `.env` |
