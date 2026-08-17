@echo off
echo Creating admin user...
cd /d "%~dp0\backend"
python -c "
from database import init_db, SessionLocal
from models.user import User
import bcrypt

init_db()
db = SessionLocal()
existing = db.query(User).filter(User.username == 'admin').first()
if existing:
    print('Admin user already exists!')
else:
    pw = 'admin123'.encode('utf-8')
    hashed = bcrypt.hashpw(pw, bcrypt.gensalt()).decode('utf-8')
    user = User(
        username='admin',
        full_name='admin',
        password_hash=hashed,
        role='admin',
    )
    db.add(user)
    db.commit()
    print('Admin user created successfully!')
    print('Username: admin')
    print('Password: admin123')
db.close()
"
pause
