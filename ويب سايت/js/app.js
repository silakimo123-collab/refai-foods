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
    document.getElementById('mainNav').classList.remove('open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getPageLabel(page) {
    const map = { home: 'الرئيسية', offers: 'العروض', branches: 'فروعنا', 'order-tracking': 'تتبع الطلب' };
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

async function showMyOrders() {
    const phone = localStorage.getItem('refai_phone');
    if (!phone) return;
    toggleAccount();
    showToast('<i class="fas fa-spinner fa-spin"></i> جاري تحميل طلباتك...');
    try {
        const res = await fetch(`${API}/api/orders`);
        const orders = await res.json();
        const myOrders = orders.filter(o => o.customer_phone === phone);
        const content = document.getElementById('content');
        showPage('home');
        if (myOrders.length === 0) {
            content.innerHTML = '<div class="loading-state"><i class="fas fa-box-open"></i> لا توجد طلبات سابقة</div>';
        } else {
            content.innerHTML = `
                <h2 class="page-title" style="margin-bottom:20px"><i class="fas fa-box"></i> طلباتي</h2>
                <div>
                    ${myOrders.map(o => `
                        <div class="order-history-item" onclick="trackOrderDirect('${o.order_number}')">
                            <div>
                                <strong><i class="fas fa-receipt" style="color:var(--gold);margin-left:4px"></i> ${o.order_number}</strong>
                                <span style="color:var(--text-muted);font-size:13px;margin-right:8px"><i class="fas fa-calendar"></i> ${new Date(o.created_at).toLocaleDateString('ar-EG')}</span>
                            </div>
                            <div style="display:flex;align-items:center;gap:10px">
                                <span class="status-badge status-${o.status}">${getStatusText(o.status)}</span>
                                <span style="font-weight:700;color:var(--primary);font-size:15px">${o.total_amount.toFixed(2)} ج.م</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
        }
    } catch (e) {
        showToast('خطأ في تحميل الطلبات');
    }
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
    try {
        const res = await fetch(`${API}/api/orders/${orderNumber}`);
        if (!res.ok) {
            document.getElementById('trackingResult').innerHTML = '<div class="loading-state"><i class="fas fa-exclamation-circle"></i> الطلب غير موجود</div>';
            return;
        }
        const order = await res.json();
        const statuses = ['pending', 'confirmed', 'preparing', 'ready', 'delivered'];
        const currentIdx = statuses.indexOf(order.status);
        const stepIcons = ['fas fa-clock', 'fas fa-check-circle', 'fas fa-utensils', 'fas fa-box', 'fas fa-truck'];
        const stepLabels = ['انتظار', 'تأكيد', 'تحضير', 'جاهز', 'توصيل'];

        document.getElementById('trackingResult').innerHTML = `
            <div class="tracking-result">
                <h3 style="font-size:18px;font-weight:800;margin-bottom:12px"><i class="fas fa-receipt" style="color:var(--gold);margin-left:6px"></i> رقم الطلب: ${order.order_number}</h3>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;font-size:14px">
                    <div><i class="fas fa-calendar" style="color:var(--gold);margin-left:4px"></i> ${new Date(order.created_at).toLocaleDateString('ar-EG')}</div>
                    <div><i class="fas fa-money-bill" style="color:var(--gold);margin-left:4px"></i> الإجمالي: <strong>${order.total_amount.toFixed(2)} ج.م</strong></div>
                    <div><i class="fas fa-info-circle" style="color:var(--gold);margin-left:4px"></i> الحالة: <strong>${getStatusText(order.status)}</strong></div>
                </div>
                <div class="tracking-status">
                    ${statuses.map((s, i) => `
                        <div class="tracking-step ${i < currentIdx ? 'done' : ''} ${i === currentIdx ? 'active' : ''}">
                            <div class="step-icon"><i class="${stepIcons[i]}"></i></div>
                            <div class="step-label">${stepLabels[i]}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    } catch (e) {
        showToast('خطأ في تتبع الطلب');
    }
}

function openCheckout() {
    if (cart.length === 0) {
        showToast('السلة فاضية!');
        return;
    }
    toggleCart();
    document.getElementById('checkoutModal').classList.add('open');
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

    if (!name || !phone) {
        showToast('من فضلك أدخل الاسم ورقم الهاتف');
        return;
    }

    const orderData = {
        customer_name: name,
        customer_phone: phone,
        customer_address: address,
        branch_id: selectedBranch ? parseInt(selectedBranch) : null,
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
                    return;
                }
            }
            cart = [];
            localStorage.setItem('refai_cart', '[]');
            updateCartUI();
            closeCheckout();
            showToast(`<i class="fas fa-check-circle"></i> تم الطلب بنجاح! رقم: ${result.order_number}`);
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
