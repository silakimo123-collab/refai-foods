const API = '';
let cart = JSON.parse(localStorage.getItem('refai_cart') || '[]');
let products = [];
let branches = [];
let categories = [];
let selectedBranch = '';
let selectedCategory = '';
let currentReviewProductId = null;
let currentRating = 0;

document.addEventListener('DOMContentLoaded', () => {
    loadBranches();
    loadCategories();
    loadProducts();
    updateCartUI();
    updateAccountUI();
});

function toggleSearch() {
    const el = document.getElementById('searchSection');
    el.style.display = el.style.display === 'none' ? 'block' : 'none';
    if (el.style.display === 'block') document.getElementById('searchInput').focus();
}

function toggleMobileNav() {
    document.getElementById('mainNav').classList.toggle('open');
}

function showPage(page) {
    document.querySelectorAll('[id^="page-"]').forEach(p => p.style.display = 'none');
    const target = document.getElementById(`page-${page}`);
    if (target) target.style.display = 'block';
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => {
        if (l.textContent.trim().includes(getPageLabel(page))) l.classList.add('active');
    });
    if (page === 'home') loadProducts();
    if (page === 'offers') loadOffers();
    if (page === 'branches') loadBranchesPage();
    if (page === 'my-orders') loadMyOrders();
    document.getElementById('mainNav').classList.remove('open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getPageLabel(page) {
    const map = { home: 'الرئيسية', offers: 'العروض', branches: 'فروعنا', 'order-tracking': 'تتبع الطلب', 'my-orders': 'طلباتي' };
    return map[page] || '';
}

async function loadBranches() {
    try {
        const res = await fetch(`${API}/api/branches`);
        branches = await res.json();
        const select = document.getElementById('branchSelect');
        select.innerHTML = '<option value="">جميع الفروع</option>';
        branches.forEach(b => {
            const opt = document.createElement('option');
            opt.value = b.id;
            opt.textContent = `${b.name_ar || b.name} - ${b.city || ''}`;
            select.appendChild(opt);
        });
    } catch (e) {
        console.error('Failed to load branches:', e);
    }
}

async function loadBranchesPage() {
    const content = document.getElementById('branchesContent');
    if (branches.length === 0) {
        try {
            const res = await fetch(`${API}/api/branches`);
            branches = await res.json();
        } catch (e) {
            content.innerHTML = '<div class="loading-state"><i class="fas fa-exclamation-triangle"></i> خطأ في تحميل البيانات</div>';
            return;
        }
    }
    if (branches.length === 0) {
        content.innerHTML = '<div class="loading-state"><i class="fas fa-store"></i> لا توجد فروع حالياً</div>';
        return;
    }
    content.innerHTML = `
        <div class="branches-grid">
            ${branches.map(b => `
                <div class="branch-card">
                    <h3><i class="fas fa-store" style="color:var(--gold);margin-left:8px"></i> ${b.name_ar || b.name}</h3>
                    <div class="branch-info"><i class="fas fa-map-marker-alt"></i> ${b.address || 'العنوان غير متوفر'}</div>
                    <div class="branch-info"><i class="fas fa-city"></i> ${b.city || ''}</div>
                    <div class="branch-info"><i class="fas fa-phone-alt"></i> ${b.phone || ''}</div>
                    <div class="branch-info"><i class="fas fa-box-open"></i> ${b.products_count || 0} منتج متوفر</div>
                </div>
            `).join('')}
        </div>
    `;
}

async function loadCategories() {
    try {
        const res = await fetch(`${API}/api/products/categories`);
        categories = await res.json();
        renderCategories();
    } catch (e) {
        console.error('Failed to load categories:', e);
    }
}

function renderCategories() {
    const nav = document.getElementById('categoryNav');
    nav.innerHTML = '<button class="cat-btn active" onclick="filterCategory(\'\', this)">🏷️ الكل</button>';
    categories.forEach(c => {
        const btn = document.createElement('button');
        btn.className = 'cat-btn';
        btn.textContent = c.name_ar || c.name;
        btn.onclick = () => filterCategory(c.name, btn);
        nav.appendChild(btn);
    });
}

function filterCategory(cat, btn) {
    selectedCategory = cat;
    document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    loadProducts();
}

function searchProducts() {
    clearTimeout(window._searchTimeout);
    window._searchTimeout = setTimeout(() => loadProducts(), 300);
}

async function loadProducts() {
    const search = document.getElementById('searchInput').value;
    const branchId = document.getElementById('branchSelect').value;
    selectedBranch = branchId;

    let url = `${API}/api/products?available_only=true`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    if (selectedCategory) url += `&category=${encodeURIComponent(selectedCategory)}`;
    if (branchId) url += `&branch_id=${branchId}`;

    try {
        const res = await fetch(url);
        products = await res.json();
        renderProducts();
    } catch (e) {
        document.getElementById('content').innerHTML = '<div class="loading-state"><i class="fas fa-exclamation-triangle"></i> خطأ في تحميل البيانات</div>';
    }
}

function renderProducts() {
    const content = document.getElementById('content');
    if (products.length === 0) {
        content.innerHTML = '<div class="loading-state"><i class="fas fa-box-open"></i> لا توجد منتجات متاحة حالياً</div>';
        return;
    }

    const icons = ['🍬', '🍭', '🍫', '🧁', '🍰', '🎂', '🍮', '🍩', '🍪', '🥮', '🍡', '🍨'];

    content.innerHTML = `
        <div class="products-grid">
            ${products.map((p, i) => `
                <div class="product-card" onclick="showProductDetail(${p.id})">
                    <div class="product-thumb">
                        ${p.image_url
                            ? `<img src="${p.image_url}" alt="${p.name_ar || p.name}">`
                            : icons[i % icons.length]
                        }
                        <span class="stock-tag ${p.in_stock ? 'in-stock' : 'out-of-stock'}">
                            ${p.in_stock ? '<i class="fas fa-check-circle"></i> متوفر' : '<i class="fas fa-times-circle"></i> نفذ'}
                        </span>
                    </div>
                    <div class="product-body">
                        <div class="product-category">${p.category_ar || p.category || ''}</div>
                        <div class="product-name">${p.name_ar || p.name}</div>
                        <div class="product-rating">
                            <span class="stars">${renderStars(p.average_rating || 0)}</span>
                            <span class="count">(${p.review_count || 0})</span>
                        </div>
                        <div class="product-footer">
                            <div class="product-price">
                                ${p.price.toFixed(2)} <small>ج.م</small>
                            </div>
                            <button class="add-btn" onclick="event.stopPropagation();addToCart(${p.id})" ${!p.in_stock ? 'disabled' : ''}>
                                <i class="fas fa-plus"></i>
                            </button>
                        </div>
                        ${p.total_quantity !== undefined ? `<div style="font-size:12px;color:var(--text-muted);margin-top:6px"><i class="fas fa-box"></i> المتوفر: ${p.total_quantity} قطعة</div>` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function renderStars(rating) {
    const full = Math.floor(rating);
    const empty = 5 - full;
    return '<i class="fas fa-star"></i>'.repeat(full) + '<i class="far fa-star"></i>'.repeat(empty);
}

async function showProductDetail(productId) {
    try {
        const [prodRes, reviewRes] = await Promise.all([
            fetch(`${API}/api/products/${productId}`),
            fetch(`${API}/api/reviews/product/${productId}`),
        ]);
        const p = await prodRes.json();
        const rev = await reviewRes.json();
        const icons = ['🍬', '🍭', '🍫', '🧁', '🍰', '🎂', '🍮', '🍩', '🍪', '🥮', '🍡', '🍨'];

        document.getElementById('productModalContent').innerHTML = `
            <button class="close-btn modal-close" onclick="closeProductModal()"><i class="fas fa-times"></i></button>
            <div style="text-align:center;font-size:80px;padding:30px;background:linear-gradient(135deg,var(--gold-light),var(--gold));border-radius:var(--radius-xl);margin:24px">
                ${icons[p.id % icons.length]}
            </div>
            <div style="padding:0 24px 24px">
                <h2 style="font-size:22px;font-weight:800;margin-bottom:4px;color:var(--text)">${p.name_ar || p.name}</h2>
                <p style="color:var(--gold);font-weight:600;margin-bottom:12px;font-size:14px"><i class="fas fa-tag"></i> ${p.category_ar || p.category || ''}</p>
                <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">
                    <span style="font-size:28px;font-weight:800;color:var(--primary)">${p.price.toFixed(2)} <small style="font-size:14px;color:var(--text-muted)">ج.م</small></span>
                    <div class="product-rating">
                        <span class="stars">${renderStars(rev.average_rating)}</span>
                        <span class="count">${rev.average_rating.toFixed(1)} (${rev.total_reviews} تقييم)</span>
                    </div>
                </div>
                ${p.description_ar || p.description ? `<p style="margin:12px 0;line-height:1.8;color:var(--text-secondary);font-size:14px">${p.description_ar || p.description}</p>` : ''}
                ${p.branches_stock && p.branches_stock.length > 0 ? `
                    <h3 style="margin-top:20px;font-size:15px;font-weight:700;margin-bottom:10px"><i class="fas fa-store" style="color:var(--gold);margin-left:6px"></i> التوفر في الفروع:</h3>
                    <div style="border:1px solid var(--border);border-radius:var(--radius-md);overflow:hidden">
                        ${p.branches_stock.map(bs => `
                            <div style="display:flex;justify-content:space-between;padding:10px 14px;border-bottom:1px solid var(--border)">
                                <span style="font-size:14px"><i class="fas fa-map-marker-alt" style="color:var(--gold);margin-left:6px"></i> ${bs.branch_name_ar || bs.branch_name}</span>
                                <span style="color:${bs.quantity > 0 ? 'var(--success)' : 'var(--danger)'};font-weight:700;font-size:13px">
                                    ${bs.quantity > 0 ? `<i class="fas fa-check-circle"></i> ${bs.quantity} متوفر` : '<i class="fas fa-times-circle"></i> نفذ'}
                                </span>
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
                <div style="display:flex;gap:10px;margin-top:20px">
                    <button class="btn btn-primary" onclick="addToCart(${p.id});closeProductModal()" ${!p.in_stock ? 'disabled' : ''} style="flex:1">
                        <i class="fas fa-shopping-bag"></i> ${p.in_stock ? 'أضف للسلة' : 'غير متاح'}
                    </button>
                    <button class="btn btn-outline" onclick="openReviewModal(${p.id})" style="flex:1;color:var(--primary);border-color:var(--primary)">
                        <i class="fas fa-star"></i> قيم هذا المنتج
                    </button>
                </div>
                <div class="reviews-section" style="margin-top:24px">
                    <h3 style="font-size:15px;font-weight:700;margin-bottom:12px"><i class="fas fa-comments" style="color:var(--gold);margin-left:6px"></i> التقييمات (${rev.total_reviews})</h3>
                    ${rev.reviews.length === 0 ? '<p style="color:var(--text-muted);font-size:14px"><i class="fas fa-info-circle"></i> لا توجد تقييمات بعد</p>' : ''}
                    ${rev.reviews.map(r => `
                        <div class="review-item">
                            <div class="review-header">
                                <span class="review-name"><i class="fas fa-user-circle" style="color:var(--gold);margin-left:4px"></i> ${r.customer_name}</span>
                                <span class="review-stars">${renderStars(r.rating)}</span>
                            </div>
                            <div class="review-date">${new Date(r.created_at).toLocaleDateString('ar-EG')}</div>
                            ${r.comment ? `<div class="review-comment">${r.comment}</div>` : ''}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        document.getElementById('productModal').classList.add('open');
    } catch (e) {
        console.error('Failed to load product:', e);
    }
}

function closeProductModal() {
    document.getElementById('productModal').classList.remove('open');
}

function openReviewModal(productId) {
    currentReviewProductId = productId;
    currentRating = 0;
    document.getElementById('reviewName').value = '';
    document.getElementById('reviewComment').value = '';
    document.querySelectorAll('#starRating span').forEach(s => s.classList.remove('active'));
    document.getElementById('reviewModal').classList.add('open');
}

function closeReviewModal() {
    document.getElementById('reviewModal').classList.remove('open');
}

function setRating(n) {
    currentRating = n;
    document.querySelectorAll('#starRating span').forEach((s, i) => {
        s.classList.toggle('active', i < n);
    });
}

async function submitReview() {
    const name = document.getElementById('reviewName').value.trim();
    const comment = document.getElementById('reviewComment').value.trim();
    if (!name || currentRating === 0) {
        showToast('من فضلك أدخل اسمك وتقييمك');
        return;
    }
    try {
        const res = await fetch(`${API}/api/reviews`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                product_id: currentReviewProductId,
                customer_name: name,
                rating: currentRating,
                comment: comment,
            }),
        });
        if (res.ok) {
            closeReviewModal();
            showToast('شكراً لتقييمك! <i class="fas fa-check-circle"></i>');
            showProductDetail(currentReviewProductId);
        }
    } catch (e) {
        showToast('خطأ في إرسال التقييم');
    }
}

async function loadOffers() {
    const content = document.getElementById('offersContent');
    try {
        const res = await fetch(`${API}/api/news`);
        const offers = await res.json();
        if (offers.length === 0) {
            content.innerHTML = '<div class="loading-state"><i class="fas fa-tags"></i> لا توجد عروض حالياً</div>';
            return;
        }
        content.innerHTML = `
            <div class="offers-grid">
                ${offers.map(o => `
                    <div class="offer-card">
                        <div class="offer-banner">${o.type === 'offer' ? '<i class="fas fa-percentage"></i>' : '<i class="fas fa-newspaper"></i>'}</div>
                        <div class="offer-body">
                            <div class="offer-title">${o.title}</div>
                            ${o.discount_percent > 0 ? `<div class="offer-discount"><i class="fas fa-tag"></i> خصم ${o.discount_percent}%</div>` : ''}
                            <div class="offer-text">${o.content}</div>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (e) {
        content.innerHTML = '<div class="loading-state"><i class="fas fa-exclamation-triangle"></i> خطأ في تحميل العروض</div>';
    }
}

function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    if (!product || !product.in_stock) return;
    const existing = cart.find(item => item.id === productId);
    if (existing) {
        existing.quantity += 1;
    } else {
        cart.push({
            id: product.id,
            name: product.name_ar || product.name,
            price: product.price,
            quantity: 1,
        });
    }
    localStorage.setItem('refai_cart', JSON.stringify(cart));
    updateCartUI();
    showToast('<i class="fas fa-check-circle"></i> تمت الإضافة للسلة');
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    localStorage.setItem('refai_cart', JSON.stringify(cart));
    updateCartUI();
}

function changeQty(productId, delta) {
    const item = cart.find(i => i.id === productId);
    if (!item) return;
    item.quantity += delta;
    if (item.quantity <= 0) {
        removeFromCart(productId);
        return;
    }
    localStorage.setItem('refai_cart', JSON.stringify(cart));
    updateCartUI();
}

function updateCartUI() {
    const totalQty = cart.reduce((sum, i) => sum + i.quantity, 0);
    const badge = document.getElementById('cartCount');
    badge.textContent = totalQty;
    badge.style.display = totalQty > 0 ? 'flex' : 'none';

    const cartItems = document.getElementById('cartItems');
    if (cart.length === 0) {
        cartItems.innerHTML = '<div class="cart-empty"><i class="fas fa-shopping-bag"></i><br>السلة فاضية<br><small>أضف منتجات للسلة للبدء</small></div>';
    } else {
        cartItems.innerHTML = cart.map(item => `
            <div class="cart-item">
                <div class="cart-item-info">
                    <div class="cart-item-name">${item.name}</div>
                    <div class="cart-item-price">${(item.price * item.quantity).toFixed(2)} ج.م</div>
                </div>
                <div class="cart-item-qty">
                    <button onclick="changeQty(${item.id}, -1)"><i class="fas fa-minus"></i></button>
                    <span>${item.quantity}</span>
                    <button onclick="changeQty(${item.id}, 1)"><i class="fas fa-plus"></i></button>
                </div>
            </div>
        `).join('');
    }
    const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
    document.getElementById('cartTotal').textContent = total.toFixed(2) + ' ج.م';
}

function toggleCart() {
    document.getElementById('cartOverlay').classList.toggle('open');
    document.getElementById('cartSidebar').classList.toggle('open');
}

function toggleAccount() {
    document.getElementById('accountOverlay').classList.toggle('open');
    document.getElementById('accountSidebar').classList.toggle('open');
    updateAccountUI();
}

function updateAccountUI() {
    const content = document.getElementById('accountContent');
    const phone = localStorage.getItem('refai_phone');
    if (!phone) {
        content.innerHTML = `
            <div class="account-section">
                <h3><i class="fas fa-sign-in-alt" style="color:var(--gold);margin-left:6px"></i> تسجيل الدخول</h3>
                <div class="form-group">
                    <label><i class="fas fa-user"></i> الاسم</label>
                    <input type="text" id="loginName" placeholder="أدخل اسمك">
                </div>
                <div class="form-group">
                    <label><i class="fas fa-phone"></i> رقم الهاتف</label>
                    <input type="tel" id="loginPhone" placeholder="01xxxxxxxxx">
                </div>
                <button class="btn btn-primary btn-block" onclick="loginAccount()">
                    <i class="fas fa-sign-in-alt"></i> دخول
                </button>
            </div>
        `;
    } else {
        const name = localStorage.getItem('refai_name') || '';
        content.innerHTML = `
            <div class="account-section">
                <h3><i class="fas fa-user-circle" style="color:var(--gold);margin-left:6px"></i> مرحباً ${name}!</h3>
                <p style="margin-bottom:16px;color:var(--text-muted);font-size:14px"><i class="fas fa-phone"></i> ${phone}</p>
                <button class="btn btn-primary btn-block" onclick="showMyOrders()" style="margin-bottom:10px">
                    <i class="fas fa-box"></i> طلباتي
                </button>
                <button class="btn btn-primary btn-block" onclick="showPage('order-tracking');toggleAccount()" style="margin-bottom:10px">
                    <i class="fas fa-search"></i> تتبع طلب
                </button>
                <button class="btn btn-outline btn-block" onclick="logoutAccount()" style="color:var(--danger);border-color:var(--danger)">
                    <i class="fas fa-sign-out-alt"></i> خروج
                </button>
            </div>
        `;
    }
}

async function loginAccount() {
    const name = document.getElementById('loginName').value.trim();
    const phone = document.getElementById('loginPhone').value.trim();
    if (!name || !phone) {
        showToast('أدخل الاسم ورقم الهاتف');
        return;
    }
    try {
        const res = await fetch(`${API}/api/customers/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, phone }),
        });
        const data = await res.json();
        if (res.ok) {
            localStorage.setItem('refai_phone', phone);
            localStorage.setItem('refai_name', name);
            updateAccountUI();
            toggleAccount();
            showToast(`<i class="fas fa-check-circle"></i> مرحباً ${name}!`);
        } else {
            showToast(data.detail || 'حدث خطأ');
        }
    } catch (e) {
        localStorage.setItem('refai_phone', phone);
        localStorage.setItem('refai_name', name);
        updateAccountUI();
        toggleAccount();
        showToast(`<i class="fas fa-check-circle"></i> مرحباً ${name}!`);
    }
}

function logoutAccount() {
    localStorage.removeItem('refai_phone');
    localStorage.removeItem('refai_name');
    updateAccountUI();
    showToast('<i class="fas fa-sign-out-alt"></i> تم تسجيل الخروج');
}

function closeAccount() {
    document.getElementById('accountOverlay').classList.remove('open');
    document.getElementById('accountSidebar').classList.remove('open');
}

async function showMyOrders() {
    closeAccount();
    showPage('my-orders');
}

async function loadMyOrders() {
    const phone = localStorage.getItem('refai_phone');
    const container = document.getElementById('myOrdersContent');
    if (!phone) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-user-lock" style="font-size:48px;color:var(--gold);margin-bottom:16px"></i>
                <h3 style="margin-bottom:8px;color:var(--text)">سجّل دخولك لعرض طلباتك</h3>
                <p style="color:var(--text-muted);margin-bottom:20px">ادخل اسمك ورقم هاتفك عشان تقدر تشوف كل طلباتك</p>
                <div style="max-width:400px;margin:0 auto">
                    <div class="form-group" style="text-align:right;margin-bottom:12px">
                        <label style="font-size:13px;font-weight:600;color:var(--text)"><i class="fas fa-user" style="color:var(--gold);margin-left:4px"></i> الاسم</label>
                        <input type="text" id="myOrdersName" placeholder="أدخل اسمك" style="width:100%;padding:12px 16px;border:2px solid var(--border);border-radius:var(--radius-md);font-family:'Cairo',sans-serif;font-size:14px">
                    </div>
                    <div class="form-group" style="text-align:right;margin-bottom:16px">
                        <label style="font-size:13px;font-weight:600;color:var(--text)"><i class="fas fa-phone" style="color:var(--gold);margin-left:4px"></i> رقم الهاتف</label>
                        <input type="tel" id="myOrdersPhone" placeholder="01xxxxxxxxx" style="width:100%;padding:12px 16px;border:2px solid var(--border);border-radius:var(--radius-md);font-family:'Cairo',sans-serif;font-size:14px">
                    </div>
                    <button class="btn btn-primary" onclick="loginAndShowOrders()" style="width:100%">
                        <i class="fas fa-sign-in-alt"></i> عرض طلباتي
                    </button>
                </div>
            </div>
        `;
        return;
    }

    container.innerHTML = '<div class="loading-state"><i class="fas fa-spinner fa-spin"></i> جاري تحميل طلباتك...</div>';
    try {
        const res = await fetch(`${API}/api/orders?phone=${encodeURIComponent(phone)}`);
        const orders = await res.json();

        if (orders.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-box-open" style="font-size:48px;color:var(--gold);margin-bottom:16px"></i>
                    <h3 style="margin-bottom:8px;color:var(--text)">مفيش طلبات لسه</h3>
                    <p style="color:var(--text-muted);margin-bottom:20px">ابدأ تسوق واعمل أول أوردر!</p>
                    <button class="btn btn-primary" onclick="showPage('home')">
                        <i class="fas fa-shopping-bag"></i> تصفّح المنتجات
                    </button>
                </div>
            `;
            return;
        }

        const name = localStorage.getItem('refai_name') || '';
        const paymentLabels = { cash: 'كاش', card: 'بطاقة', vodafone_cash: 'فودافون كاش', fawry: 'فوري' };

        let html = `
            <div class="my-orders-header">
                <div class="my-orders-user">
                    <i class="fas fa-user-circle" style="font-size:36px;color:var(--gold)"></i>
                    <div>
                        <strong style="font-size:16px">${name || 'عميل'}</strong>
                        <small style="display:block;color:var(--text-muted);font-size:13px"><i class="fas fa-phone" style="margin-left:4px"></i> ${phone}</small>
                    </div>
                </div>
                <div class="my-orders-stats">
                    <div class="my-stat"><span class="my-stat-num">${orders.length}</span><span class="my-stat-label">إجمالي الطلبات</span></div>
                    <div class="my-stat"><span class="my-stat-num">${orders.filter(o => o.status === 'pending').length}</span><span class="my-stat-label">معلقة</span></div>
                    <div class="my-stat"><span class="my-stat-num">${orders.filter(o => o.status === 'delivered').length}</span><span class="my-stat-label">تم التوصيل</span></div>
                </div>
            </div>
        `;

        html += '<div class="my-orders-list">';
        orders.forEach(o => {
            const date = new Date(o.created_at).toLocaleDateString('ar-EG', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
            const time = new Date(o.created_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
            html += `
                <div class="my-order-card" onclick="trackOrderDirect('${o.order_number}')">
                    <div class="my-order-top">
                        <div class="my-order-num">
                            <i class="fas fa-receipt" style="color:var(--gold)"></i>
                            ${o.order_number}
                        </div>
                        <span class="tracking-status-badge status-${o.status}">${getStatusText(o.status)}</span>
                    </div>
                    <div class="my-order-info">
                        <div><i class="fas fa-calendar" style="color:var(--gold);margin-left:4px"></i> ${date}</div>
                        <div><i class="fas fa-clock" style="color:var(--gold);margin-left:4px"></i> ${time}</div>
                        <div><i class="fas fa-wallet" style="color:var(--gold);margin-left:4px"></i> ${paymentLabels[o.payment_method] || o.payment_method || '-'}</div>
                    </div>
                    <div class="my-order-bottom">
                        <span class="my-order-total">${Number(o.total_amount).toFixed(2)} ج.م</span>
                        <button class="my-order-track-btn" onclick="event.stopPropagation();trackOrderDirect('${o.order_number}')">
                            <i class="fas fa-shipping-fast"></i> تتبع
                        </button>
                    </div>
                </div>
            `;
        });
        html += '</div>';

        container.innerHTML = html;
    } catch (e) {
        container.innerHTML = '<div class="loading-state" style="color:var(--danger)"><i class="fas fa-exclamation-triangle"></i> خطأ في تحميل الطلبات</div>';
    }
}

async function loginAndShowOrders() {
    const name = document.getElementById('myOrdersName').value.trim();
    const phone = document.getElementById('myOrdersPhone').value.trim();
    if (!name || !phone) {
        showToast('أدخل الاسم ورقم الهاتف');
        return;
    }
    localStorage.setItem('refai_phone', phone);
    localStorage.setItem('refai_name', name);
    // Also register/login
    try {
        await fetch(`${API}/api/customers/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, phone }),
        });
    } catch (e) {}
    loadMyOrders();
    showToast(`<i class="fas fa-check-circle"></i> مرحباً ${name}!`);
}

function getStatusText(status) {
    const map = {
        pending: '<i class="fas fa-clock"></i> قيد الانتظار',
        confirmed: '<i class="fas fa-check-circle"></i> مؤكد',
        preparing: '<i class="fas fa-utensils"></i> قيد التحضير',
        ready: '<i class="fas fa-box"></i> جاهز',
        delivered: '<i class="fas fa-truck"></i> تم التوصيل',
        cancelled: '<i class="fas fa-times-circle"></i> ملغي',
    };
    return map[status] || status;
}

function trackOrderDirect(orderNumber) {
    document.getElementById('trackingInput').value = orderNumber;
    showPage('order-tracking');
    trackOrder();
}

async function trackOrder() {
    const orderNumber = document.getElementById('trackingInput').value.trim();
    if (!orderNumber) {
        showToast('أدخل رقم الطلب');
        return;
    }
    const resultDiv = document.getElementById('trackingResult');
    resultDiv.innerHTML = '<div class="loading-state"><i class="fas fa-spinner fa-spin"></i> جاري البحث...</div>';
    try {
        const res = await fetch(`${API}/api/orders/${orderNumber}`);
        if (!res.ok) {
            resultDiv.innerHTML = '<div class="loading-state" style="color:var(--danger)"><i class="fas fa-exclamation-circle"></i> الطلب غير موجود - تأكد من رقم الطلب</div>';
            return;
        }
        const order = await res.json();
        const statuses = ['pending', 'confirmed', 'preparing', 'ready', 'delivered'];
        const currentIdx = statuses.indexOf(order.status);
        const stepIcons = ['fas fa-clock', 'fas fa-check-circle', 'fas fa-utensils', 'fas fa-box', 'fas fa-truck'];
        const stepLabels = ['انتظار', 'تأكيد', 'تحضير', 'جاهز', 'توصيل'];
        const paymentLabels = { cash: 'الدفع عند الاستلام', card: 'بطاقة ائتمان', vodafone_cash: 'فودافون كاش', fawry: 'فوري' };

        let itemsHtml = '';
        if (order.items && order.items.length > 0) {
            itemsHtml = '<table class="tracking-table"><thead><tr><th>المنتج</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>';
            order.items.forEach(item => {
                itemsHtml += `<tr><td>${item.product_name}</td><td>${item.quantity}</td><td>${Number(item.unit_price).toFixed(2)} ج.م</td><td>${Number(item.total_price).toFixed(2)} ج.م</td></tr>`;
            });
            itemsHtml += '</tbody></table>';
        }

        resultDiv.innerHTML = `
            <div class="tracking-result">
                <!-- Status Stepper -->
                <div class="tracking-status">
                    ${statuses.map((s, i) => `
                        <div class="tracking-step ${i < currentIdx ? 'done' : ''} ${i === currentIdx ? 'active' : ''}">
                            <div class="step-icon"><i class="${stepIcons[i]}"></i></div>
                            <div class="step-label">${stepLabels[i]}</div>
                        </div>
                    `).join('')}
                </div>

                <!-- Order Info Card -->
                <div class="tracking-card" style="margin-top:20px">
                    <div class="tracking-card-header">
                        <span class="tracking-status-badge status-${order.status}">${getStatusText(order.status)}</span>
                        <span class="tracking-order-num">#${order.order_number}</span>
                    </div>
                    <div class="tracking-info-grid">
                        <div class="tracking-info-item">
                            <div class="tracking-info-label"><i class="fas fa-user"></i> العميل</div>
                            <div class="tracking-info-value">${order.customer_name}</div>
                        </div>
                        <div class="tracking-info-item">
                            <div class="tracking-info-label"><i class="fas fa-phone"></i> الهاتف</div>
                            <div class="tracking-info-value">${order.customer_phone || '-'}</div>
                        </div>
                        <div class="tracking-info-item">
                            <div class="tracking-info-label"><i class="fas fa-map-marker-alt"></i> العنوان</div>
                            <div class="tracking-info-value">${order.customer_address || 'غير محدد'}</div>
                        </div>
                        <div class="tracking-info-item">
                            <div class="tracking-info-label"><i class="fas fa-wallet"></i> الدفع</div>
                            <div class="tracking-info-value">${paymentLabels[order.payment_method] || order.payment_method}</div>
                        </div>
                        <div class="tracking-info-item">
                            <div class="tracking-info-label"><i class="fas fa-calendar"></i> التاريخ</div>
                            <div class="tracking-info-value">${new Date(order.created_at).toLocaleString('ar-EG')}</div>
                        </div>
                        ${order.notes ? `<div class="tracking-info-item"><div class="tracking-info-label"><i class="fas fa-sticky-note"></i> ملاحظات</div><div class="tracking-info-value">${order.notes}</div></div>` : ''}
                    </div>
                </div>

                <!-- Items -->
                ${itemsHtml ? `
                <div class="tracking-card" style="margin-top:16px">
                    <div class="tracking-card-title"><i class="fas fa-list"></i> المنتجات المطلوبة</div>
                    ${itemsHtml}
                </div>
                ` : ''}

                <!-- Total -->
                <div class="tracking-total">
                    <span>المبلغ الإجمالي:</span>
                    <span class="tracking-total-value">${Number(order.total_amount).toFixed(2)} ج.م</span>
                </div>

                <!-- Actions -->
                <div class="tracking-actions">
                    <a href="https://wa.me/201206387112?text=مرحباً، عايز أستفسر عن أوردر رقم ${order.order_number}" target="_blank" class="tracking-action-btn wa">
                        <i class="fab fa-whatsapp"></i> استفسار عبر واتساب
                    </a>
                    <button class="tracking-action-btn" onclick="trackOrder()">
                        <i class="fas fa-arrows-rotate"></i> تحديث الحالة
                    </button>
                </div>
            </div>
        `;
    } catch (e) {
        resultDiv.innerHTML = '<div class="loading-state" style="color:var(--danger)"><i class="fas fa-exclamation-triangle"></i> خطأ في الاتصال بالسيرفر</div>';
    }
}

function openCheckout() {
    if (cart.length === 0) {
        showToast('السلة فاضية!');
        return;
    }
    toggleCart();
    document.getElementById('checkoutModal').classList.add('open');
    // Populate branch selector
    const branchSelect = document.getElementById('checkoutBranch');
    if (branchSelect && branches.length > 0) {
        const currentVal = branchSelect.value;
        branchSelect.innerHTML = '<option value="">اختر الفرع للاستلام</option>';
        branches.forEach(b => {
            const opt = document.createElement('option');
            opt.value = b.id;
            opt.textContent = b.name_ar || b.name;
            branchSelect.appendChild(opt);
        });
        if (currentVal) branchSelect.value = currentVal;
        if (selectedBranch) branchSelect.value = selectedBranch;
    }
    // Pre-fill from localStorage
    const savedName = localStorage.getItem('refai_name');
    const savedPhone = localStorage.getItem('refai_phone');
    const nameInput = document.getElementById('customerName');
    const phoneInput = document.getElementById('customerPhone');
    if (savedName && nameInput && !nameInput.value) nameInput.value = savedName;
    if (savedPhone && phoneInput && !phoneInput.value) phoneInput.value = savedPhone;
}

function closeCheckout() {
    document.getElementById('checkoutModal').classList.remove('open');
}

async function submitOrder() {
    const name = document.getElementById('customerName').value.trim();
    const phone = document.getElementById('customerPhone').value.trim();
    const address = document.getElementById('customerAddress').value.trim();
    const paymentMethod = document.getElementById('paymentMethod').value;
    const notes = document.getElementById('orderNotes').value.trim();
    const branchId = document.getElementById('checkoutBranch').value;

    if (!name || !phone) {
        showToast('من فضلك أدخل الاسم ورقم الهاتف');
        return;
    }

    if (!branchId) {
        showToast('من فضلك اختر الفرع للاستلام');
        return;
    }

    const orderData = {
        customer_name: name,
        customer_phone: phone,
        customer_address: address,
        branch_id: parseInt(branchId),
        items: cart.map(item => ({ product_id: item.id, quantity: item.quantity })),
        payment_method: paymentMethod,
        notes: notes,
    };

    try {
        const res = await fetch(`${API}/api/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(orderData),
        });
        const result = await res.json();
        if (res.ok) {
            if (paymentMethod !== 'cash') {
                const payRes = await fetch(`${API}/api/payments/create`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        order_id: result.id,
                        billing_name: name,
                        billing_phone: phone,
                        billing_address: address,
                        payment_method: paymentMethod,
                    }),
                });
                const payData = await payRes.json();
                if (payRes.ok && payData.iframe_url) {
                    cart = [];
                    localStorage.setItem('refai_cart', '[]');
                    updateCartUI();
                    closeCheckout();
                    window.open(payData.iframe_url, '_blank');
                    showToast(`<i class="fas fa-check-circle"></i> تم الطلب! رقم: ${result.order_number}`);
                    setTimeout(function() {
                        showPage('order-tracking');
                        document.getElementById('trackingInput').value = result.order_number;
                        trackOrder();
                    }, 500);
                    return;
                }
            }
            cart = [];
            localStorage.setItem('refai_cart', '[]');
            updateCartUI();
            closeCheckout();
            // Save phone for "My Orders"
            if (phone) localStorage.setItem('refai_phone', phone);
            if (name) localStorage.setItem('refai_name', name);
            showToast(`<i class="fas fa-check-circle"></i> تم الطلب بنجاح! رقم: ${result.order_number}`);
            // Show order tracking immediately
            setTimeout(function() {
                showPage('order-tracking');
                document.getElementById('trackingInput').value = result.order_number;
                trackOrder();
            }, 500);
        } else {
            showToast(result.detail || 'حدث خطأ');
        }
    } catch (e) {
        showToast('خطأ في الاتصال بالسيرفر');
    }
}

function showToast(message) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// === WHATSAPP CHAT WIDGET ===
function toggleWaChat() {
    var popup = document.getElementById('waChatPopup');
    var btn = document.getElementById('waChatBtn');
    if (popup.style.display === 'none' || !popup.style.display) {
        popup.style.display = 'block';
        btn.innerHTML = '<i class="fas fa-times"></i>';
        btn.style.background = '#e74c3c';
    } else {
        popup.style.display = 'none';
        btn.innerHTML = '<i class="fab fa-whatsapp"></i>';
        btn.style.background = '#25D366';
    }
}

// === SCROLL TO TOP ===
window.addEventListener('scroll', function() {
    var btn = document.getElementById('scrollTop');
    if (btn) {
        if (window.scrollY > 400) {
            btn.classList.add('visible');
        } else {
            btn.classList.remove('visible');
        }
    }
});

// === SKELETON LOADING ===
function renderSkeletonCards(count) {
    var html = '<div class="products-grid">';
    for (var i = 0; i < count; i++) {
        html += '<div class="product-card skeleton-card">';
        html += '<div class="skeleton skeleton-thumb"></div>';
        html += '<div class="skeleton-body">';
        html += '<div class="skeleton skeleton-line short"></div>';
        html += '<div class="skeleton skeleton-line medium"></div>';
        html += '<div class="skeleton skeleton-line"></div>';
        html += '</div></div>';
    }
    html += '</div>';
    return html;
}

// === SCROLL ANIMATIONS (IntersectionObserver) ===
function initScrollAnimations() {
    var observer = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
    
    document.querySelectorAll('.fade-in-up, .fade-in-right').forEach(function(el) {
        observer.observe(el);
    });
}

// Re-init animations after DOM update
var _origRenderProducts = renderProducts;
renderProducts = function() {
    _origRenderProducts();
    setTimeout(function() {
        document.querySelectorAll('.product-card').forEach(function(card, i) {
            card.classList.add('fade-in-up');
            card.style.transitionDelay = (i * 0.05) + 's';
        });
        initScrollAnimations();
        updateFavButtons();
    }, 50);
};

// === RECENTLY VIEWED ===
var recentlyViewed = JSON.parse(localStorage.getItem('refai_recently') || '[]');

function trackRecentlyViewed(product) {
    recentlyViewed = recentlyViewed.filter(function(r) { return r.id !== product.id; });
    recentlyViewed.unshift({
        id: product.id,
        name: product.name_ar || product.name,
        price: product.price,
        image_url: product.image_url || ''
    });
    if (recentlyViewed.length > 10) recentlyViewed = recentlyViewed.slice(0, 10);
    localStorage.setItem('refai_recently', JSON.stringify(recentlyViewed));
}

function renderRecentlyViewed() {
    var container = document.getElementById('productsSection');
    if (!container || recentlyViewed.length === 0) return;
    var existing = document.querySelector('.recently-viewed-section');
    if (existing) existing.remove();
    
    var icons = ['🍬', '🍭', '🍫', '🧁', '🍰', '🎂', '🍮', '🍩', '🍪', '🥮', '🍡', '🍨'];
    var section = document.createElement('div');
    section.className = 'recently-viewed-section container';
    var html = '<h2><i class="fas fa-clock-rotate-left" style="color:var(--gold);margin-left:8px"></i> شاهدت مؤخراً</h2>';
    html += '<div class="recently-scroll">';
    recentlyViewed.forEach(function(r, i) {
        html += '<div class="recently-item" onclick="showProductDetail(' + r.id + ')">';
        html += '<div class="recently-emoji">';
        if (r.image_url) {
            html += '<img src="' + r.image_url + '" style="width:60px;height:60px;object-fit:cover;border-radius:8px">';
        } else {
            html += icons[i % icons.length];
        }
        html += '</div>';
        html += '<div class="recently-name">' + r.name + '</div>';
        html += '<div class="recently-price">' + Number(r.price).toFixed(2) + ' ج.م</div>';
        html += '</div>';
    });
    html += '</div>';
    section.innerHTML = html;
    container.parentNode.insertBefore(section, container.nextSibling);
}

// Track viewed product on detail open
var _origShowProductDetail = showProductDetail;
showProductDetail = async function(productId) {
    await _origShowProductDetail(productId);
    var product = products.find(function(p) { return p.id === productId; });
    if (product) {
        trackRecentlyViewed(product);
        renderRecentlyViewed();
    }
};

// === FAVORITES ===
var favorites = JSON.parse(localStorage.getItem('refai_favorites') || '[]');

function toggleFavorite(productId, event) {
    if (event) event.stopPropagation();
    var idx = favorites.indexOf(productId);
    if (idx > -1) {
        favorites.splice(idx, 1);
        showToast('<i class="fas fa-heart-broken"></i> تمت الإزالة من المفضلة');
    } else {
        favorites.push(productId);
        showToast('<i class="fas fa-heart"></i> تمت الإضافة للمفضلة');
    }
    localStorage.setItem('refai_favorites', JSON.stringify(favorites));
    updateFavButtons();
}

function updateFavButtons() {
    document.querySelectorAll('.fav-btn').forEach(function(btn) {
        var id = parseInt(btn.dataset.productId);
        if (favorites.indexOf(id) > -1) {
            btn.classList.add('active');
            btn.innerHTML = '<i class="fas fa-heart"></i>';
        } else {
            btn.classList.remove('active');
            btn.innerHTML = '<i class="far fa-heart"></i>';
        }
    });
}

function isFavorite(productId) {
    return favorites.indexOf(productId) > -1;
}

// Add favorite buttons to product cards
var _origRenderProductsForFav = renderProducts;
renderProducts = function() {
    _origRenderProductsForFav();
    setTimeout(function() {
        document.querySelectorAll('.product-card').forEach(function(card) {
            var onclick = card.getAttribute('onclick');
            if (onclick) {
                var match = onclick.match(/showProductDetail\((\d+)\)/);
                if (match) {
                    var pid = match[1];
                    var btn = document.createElement('button');
                    btn.className = 'fav-btn' + (isFavorite(parseInt(pid)) ? ' active' : '');
                    btn.dataset.productId = pid;
                    btn.onclick = function(e) { toggleFavorite(parseInt(pid), e); };
                    btn.innerHTML = isFavorite(parseInt(pid)) ? '<i class="fas fa-heart"></i>' : '<i class="far fa-heart"></i>';
                    var thumb = card.querySelector('.product-thumb');
                    if (thumb) thumb.style.position = 'relative';
                    if (thumb) thumb.appendChild(btn);
                }
            }
        });
    }, 100);
};

// === CART BADGE ANIMATION ===
var _origAddToCart = addToCart;
addToCart = function(productId) {
    _origAddToCart(productId);
    var badge = document.getElementById('cartCount');
    if (badge) {
        badge.classList.remove('bump');
        void badge.offsetWidth;
        badge.classList.add('bump');
    }
};

// === INIT ===
document.addEventListener('DOMContentLoaded', function() {
    renderRecentlyViewed();
});
