@echo off
echo Seeding demo branches...
cd /d "%~dp0\backend"
python -c "
from database import init_db, SessionLocal
from models.product import Branch

init_db()
db = SessionLocal()

branches = [
    Branch(name='Nasr City', name_ar='فرع مدينة نصر', address='شارع مصطفى النحاس - مدينة نصر', city='القاهرة', phone='0222738888', ls_central_store_code='NC01', bc_location_code='NC01'),
    Branch(name='Heliopolis', name_ar='فرع مصر الجديدة', address='شارع الأهرام - مصر الجديدة', city='القاهرة', phone='0224180000', ls_central_store_code='HE01', bc_location_code='HE01'),
    Branch(name='Maadi', name_ar='فرع المعادي', address='شارع 9 - المعادي', city='القاهرة', phone='0225190000', ls_central_store_code='MA01', bc_location_code='MA01'),
    Branch(name='Alexandria', name_ar='فرع الإسكندرية', address='شارع فوزي معاذ - سيدي جابر', city='الإسكندرية', phone='0334280000', ls_central_store_code='AL01', bc_location_code='AL01'),
]

added = 0
for b in branches:
    existing = db.query(Branch).filter(Branch.name_ar == b.name_ar).first()
    if not existing:
        db.add(b)
        added += 1

db.commit()
print(f'Added {added} branches successfully!')
db.close()
"
pause
