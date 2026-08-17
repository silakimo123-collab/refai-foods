const API = '';
let token = localStorage.getItem('refai_admin_token') || '';
let currentSection = 'dashboard';

document.addEventListener('DOMContentLoaded', () => {
    if (token) showDashboard();
    document.getElementById('loginPassword').addEventListener('keypress', e => {
        if (e.key === 'Enter') login();
    });
});

async function login() {
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');
    if (!username || !password) {
        errorEl.textContent = 'من فضلك أدخل جميع البيانات';
        errorEl.style.display = 'block';
        return;
    }
    try {
        const res = await fetch(`${API}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
        });
        const data = await res.json();
        if (res.ok) {
            token = data.access_token;
            localStorage.setItem('refai_admin_token', token);
            showDashboard();
        } else {
            errorEl.textContent = data.detail || 'بيانات الدخول غير صحيحة';
            errorEl.style.display = 'block';
        }
    } catch (e) {
        errorEl.textContent = 'خطأ في الاتصال بالسيرفر';
        errorEl.style.display = 'block';
    }
}

function logout() {
    token = '';
    localStorage.removeItem('refai_admin_token');
    document.getElementById('loginPage').style.display = 'flex';
    document.getElementById('dashboardPage').style.display = 'none';
}

function showDashboard() {
    document.getElementById('loginPage').style.display = 'none';
    document.getElementById('dashboardPage').style.display = 'block';
    loadDashboard();
}

function showSection(section, btn) {
    currentSection = section;
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.getElementById(`section-${section}`).classList.add('active');
    document.querySelectorAll('.sidebar-nav button').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    switch (section) {
        case 'dashboard': loadDashboard(); break;
        case 'orders': loadOrders(); break;
        case 'products': loadProducts(); break;
        case 'branches': loadBranches(); break;
        case 'inventory': loadInventory(); break;
        case 'reports': loadReports(); break;
        case 'reviews': loadReviews(); break;
        case 'notifications': loadNotifications(); break;
        case 'news': loadNews(); break;
    }
}

function authHeaders() {
    return { 'Authorization': `Bearer ${token}` };
}

async function loadDashboard() {
    try {
        const res = await fetch(`${API}/api/admin/dashboard`, { headers: authHeaders() });
        if (res.status === 401) { logout(); return; }
        const data = await res.json();
        document.getElementById('dashboardStats').innerHTML = `
            <div class="stat-card"><div class="stat-icon">📦</div><div class="stat-value">${data.total_orders}</div><div class="stat-label">إجمالي الطلبات</div></div>
            <div class="stat-card"><div class="stat-icon">⏳</div><div class="stat-value">${data.pending_orders}</div><div class="stat-label">قيد الانتظار</div></div>
            <div class="stat-card"><div class="stat-icon">🍪</div><div class="stat-value">${data.total_products}</div><div class="stat-label">المنتجات</div></div>
            <div class="stat-card"><div class="stat-icon">🏪</div><div class="stat-value">${data.total_branches}</div><div class="stat-label">الفروع</div></div>
            <div class="stat-card"><div class="stat-icon">⚠️</div><div class="stat-value">${data.low_stock_count}</div><div class="stat-label">مخزون منخفض</div></div>
            <div class="stat-card"><div class="stat-icon">🚫</div><div class="stat-value">${data.out_of_stock_count}</div><div class="stat-label">نفذ</div></div>
        `;
        document.getElementById('recentOrders').innerHTML = data.recent_orders.length === 0
            ? '<div class="empty-state">لا توجد طلبات</div>'
            : renderOrdersTable(data.recent_orders);
    } catch (e) { console.error('Dashboard error:', e); }
}

async function loadOrders() {
    const status = document.getElementById('orderStatusFilter').value;
    let url = `${API}/api/orders?limit=100`;
    if (status) url += `&status=${status}`;
    try {
        const res = await fetch(url, { headers: authHeaders() });
        const orders = await res.json();
        document.getElementById('ordersTable').innerHTML = orders.length === 0
            ? '<div class="empty-state">لا توجد طلبات</div>'
            : renderOrdersTable(orders, true);
    } catch (e) { console.error('Orders error:', e); }
}

function renderOrdersTable(orders, withActions = false) {
    const statusLabels = { pending: '⏳ قيد الانتظار', confirmed: '✅ مؤكد', preparing: '👨‍🍳 تحضير', ready: '📦 جاهز', delivered: '🚚 توصيل', cancelled: '❌ ملغي' };
    let html = `<table><thead><tr><th>رقم</th><th>العميل</th><th>الهاتف</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th>${withActions ? '<th>إجراءات</th>' : ''}</tr></thead><tbody>`;
    orders.forEach(o => {
        html += `<tr><td><strong>${o.order_number}</strong></td><td>${o.customer_name}</td><td>${o.customer_phone || '-'}</td><td>${o.total_amount.toFixed(2)} ج.م</td><td><span class="status-badge status-${o.status}">${statusLabels[o.status] || o.status}</span></td><td>${new Date(o.created_at).toLocaleDateString('ar-EG')}</td>${withActions ? `<td>${renderOrderActions(o)}</td>` : ''}</tr>`;
    });
    html += '</tbody></table>';
    return html;
}

function renderOrderActions(order) {
    const btns = [];
    if (order.status === 'pending') { btns.push(`<button class="btn-sm btn-confirm" onclick="updateOrderStatus(${order.id}, 'confirmed')">تأكيد</button>`); btns.push(`<button class="btn-sm btn-cancel" onclick="updateOrderStatus(${order.id}, 'cancelled')">إلغاء</button>`); }
    else if (order.status === 'confirmed') btns.push(`<button class="btn-sm btn-prepare" onclick="updateOrderStatus(${order.id}, 'preparing')">تحضير</button>`);
    else if (order.status === 'preparing') btns.push(`<button class="btn-sm btn-ready" onclick="updateOrderStatus(${order.id}, 'ready')">جاهز</button>`);
    else if (order.status === 'ready') btns.push(`<button class="btn-sm btn-deliver" onclick="updateOrderStatus(${order.id}, 'delivered')">توصيل</button>`);
    return btns.join(' ');
}

async function updateOrderStatus(orderId, status) {
    try {
        const res = await fetch(`${API}/api/admin/orders/${orderId}/status?status=${status}`, { method: 'PUT', headers: authHeaders() });
        if (res.ok) { showToast('تم التحديث ✓'); loadOrders(); if (currentSection === 'dashboard') loadDashboard(); }
    } catch (e) { showToast('خطأ'); }
}

async function loadProducts() {
    try {
        const res = await fetch(`${API}/api/products`, { headers: authHeaders() });
        const products = await res.json();
        if (products.length === 0) { document.getElementById('productsTable').innerHTML = '<div class="empty-state">لا توجد منتجات - قم بالمزامنة</div>'; return; }
        let html = `<table><thead><tr><th>الكود</th><th>الاسم</th><th>الفئة</th><th>السعر</th><th>المخزون</th><th>الحالة</th></tr></thead><tbody>`;
        products.forEach(p => { html += `<tr><td>${p.item_no}</td><td>${p.name_ar || p.name}</td><td>${p.category || '-'}</td><td>${p.price.toFixed(2)} ج.م</td><td>${p.total_quantity || 0}</td><td>${p.in_stock ? '<span class="status-badge status-delivered">متوفر</span>' : '<span class="status-badge status-cancelled">نفذ</span>'}</td></tr>`; });
        html += '</tbody></table>';
        document.getElementById('productsTable').innerHTML = html;
    } catch (e) { console.error('Products error:', e); }
}

async function loadBranches() {
    try {
        const res = await fetch(`${API}/api/branches`, { headers: authHeaders() });
        const branches = await res.json();
        if (branches.length === 0) { document.getElementById('branchesTable').innerHTML = '<div class="empty-state">لا توجد فروع</div>'; return; }
        let html = `<table><thead><tr><th>الاسم</th><th>المدينة</th><th>العنوان</th><th>الهاتف</th><th>المنتجات</th></tr></thead><tbody>`;
        branches.forEach(b => { html += `<tr><td><strong>${b.name_ar || b.name}</strong></td><td>${b.city || '-'}</td><td>${b.address || '-'}</td><td>${b.phone || '-'}</td><td>${b.products_count}</td></tr>`; });
        html += '</tbody></table>';
        document.getElementById('branchesTable').innerHTML = html;
    } catch (e) { console.error('Branches error:', e); }
}

async function loadInventory() {
    try {
        const res = await fetch(`${API}/api/branches`, { headers: authHeaders() });
        const branches = await res.json();
        if (branches.length === 0) { document.getElementById('inventoryTable').innerHTML = '<div class="empty-state">أضف فروع أولاً</div>'; return; }
        let html = '';
        for (const b of branches) {
            const invRes = await fetch(`${API}/api/branches/${b.id}/inventory`, { headers: authHeaders() });
            const inventory = await invRes.json();
            html += `<div class="card" style="margin-bottom:20px"><h3>🏪 ${b.name_ar || b.name}</h3>`;
            if (inventory.length === 0) { html += '<div class="empty-state">لا يوجد مخزون</div>'; }
            else {
                html += `<table><thead><tr><th>المنتج</th><th>الكود</th><th>المتوفر</th><th>محجوز</th><th>الإجمالي</th><th>آخر مزامنة</th></tr></thead><tbody>`;
                inventory.forEach(inv => {
                    const qtyClass = inv.quantity <= 5 && inv.quantity > 0 ? 'status-pending' : inv.quantity === 0 ? 'status-cancelled' : 'status-delivered';
                    html += `<tr><td>${inv.product_name_ar || inv.product_name}</td><td>${inv.item_no}</td><td><span class="status-badge ${qtyClass}">${inv.quantity}</span></td><td>${inv.reserved}</td><td>${inv.total}</td><td>${inv.last_synced ? new Date(inv.last_synced).toLocaleString('ar-EG') : '-'}</td></tr>`;
                });
                html += '</tbody></table>';
            }
            html += '</div>';
        }
        document.getElementById('inventoryTable').innerHTML = html;
    } catch (e) { console.error('Inventory error:', e); }
}

async function loadReports() {
    try {
        const [overviewRes, dailyRes, topRes, branchRes] = await Promise.all([
            fetch(`${API}/api/reports/overview`, { headers: authHeaders() }),
            fetch(`${API}/api/reports/sales/daily?days=7`, { headers: authHeaders() }),
            fetch(`${API}/api/reports/products/top?limit=5`, { headers: authHeaders() }),
            fetch(`${API}/api/reports/branches/performance`, { headers: authHeaders() }),
        ]);
        const overview = await overviewRes.json();
        const daily = await dailyRes.json();
        const topProducts = await topRes.json();
        const branchPerf = await branchRes.json();

        document.getElementById('reportStats').innerHTML = `
            <div class="stat-card"><div class="stat-icon">💰</div><div class="stat-value">${overview.today_sales.toFixed(0)}</div><div class="stat-label">مبيعات اليوم (ج.م)</div></div>
            <div class="stat-card"><div class="stat-icon">📦</div><div class="stat-value">${overview.today_orders}</div><div class="stat-label">طلبات اليوم</div></div>
            <div class="stat-card"><div class="stat-icon">📅</div><div class="stat-value">${overview.month_sales.toFixed(0)}</div><div class="stat-label">مبيعات الشهر (ج.م)</div></div>
            <div class="stat-card"><div class="stat-icon">📋</div><div class="stat-value">${overview.month_orders}</div><div class="stat-label">طلبات الشهر</div></div>
            <div class="stat-card"><div class="stat-icon">⚠️</div><div class="stat-value">${overview.low_stock_items}</div><div class="stat-label">مخزون منخفض</div></div>
            <div class="stat-card"><div class="stat-icon">🍪</div><div class="stat-value">${overview.total_products}</div><div class="stat-label">إجمالي المنتجات</div></div>
        `;

        let dailyHtml = '<table><thead><tr><th>التاريخ</th><th>المبيعات</th><th>عدد الطلبات</th></tr></thead><tbody>';
        daily.forEach(d => { dailyHtml += `<tr><td>${d.date}</td><td>${d.total_sales.toFixed(2)} ج.م</td><td>${d.order_count}</td></tr>`; });
        dailyHtml += '</tbody></table>';
        document.getElementById('dailySalesChart').innerHTML = dailyHtml;

        let topHtml = '<table><thead><tr><th>#</th><th>المنتج</th><th>الكمية المباعة</th><th>الإيراد</th></tr></thead><tbody>';
        topProducts.forEach((p, i) => { topHtml += `<tr><td>${i + 1}</td><td>${p.product_name}</td><td>${p.total_quantity}</td><td>${p.total_revenue.toFixed(2)} ج.م</td></tr>`; });
        topHtml += '</tbody></table>';
        document.getElementById('topProducts').innerHTML = topHtml;

        let branchHtml = '<table><thead><tr><th>الفرع</th><th>المبيعات</th><th>عدد الطلبات</th></tr></thead><tbody>';
        branchPerf.forEach(b => { branchHtml += `<tr><td>${b.branch_name}</td><td>${b.total_sales.toFixed(2)} ج.م</td><td>${b.order_count}</td></tr>`; });
        branchHtml += '</tbody></table>';
        document.getElementById('branchPerformance').innerHTML = branchHtml;
    } catch (e) { console.error('Reports error:', e); }
}

async function loadReviews() {
    try {
        const productsRes = await fetch(`${API}/api/products`, { headers: authHeaders() });
        const products = await productsRes.json();
        let html = '';
        for (const p of products) {
            const revRes = await fetch(`${API}/api/reviews/product/${p.id}`, { headers: authHeaders() });
            const rev = await revRes.json();
            if (rev.total_reviews === 0) continue;
            html += `<div class="card" style="margin-bottom:15px">
                <h3>${p.name_ar || p.name} - ⭐ ${rev.average_rating} (${rev.total_reviews} تقييم)</h3>
                ${rev.reviews.map(r => `<div style="padding:8px 0;border-bottom:1px solid #eee"><strong>${r.customer_name}</strong> <span style="color:#f5a623">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span> <span style="color:#aaa;font-size:12px">${new Date(r.created_at).toLocaleDateString('ar-EG')}</span>${r.comment ? `<br><span style="color:#555">${r.comment}</span>` : ''}</div>`).join('')}
            </div>`;
        }
        document.getElementById('reviewsContent').innerHTML = html || '<div class="empty-state">لا توجد تقييمات بعد</div>';
    } catch (e) { console.error('Reviews error:', e); }
}

async function loadNotifications() {
    try {
        const res = await fetch(`${API}/api/notifications/admin/all`, { headers: authHeaders() });
        const notifs = await res.json();
        if (notifs.length === 0) { document.getElementById('notificationsTable').innerHTML = '<div class="empty-state">لا توجد إشعارات</div>'; return; }
        let html = `<table><thead><tr><th>العنوان</th><th>النوع</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>`;
        notifs.forEach(n => { html += `<tr><td>${n.title_ar || n.title}</td><td><span class="status-badge status-${n.type === 'alert' ? 'cancelled' : 'confirmed'}">${n.type}</span></td><td>${new Date(n.created_at).toLocaleDateString('ar-EG')}</td><td>${n.is_read ? '✅ مقروء' : '🔴 جديد'}</td></tr>`; });
        html += '</tbody></table>';
        document.getElementById('notificationsTable').innerHTML = html;
    } catch (e) { console.error('Notifications error:', e); }
}

function openSendNotification() { document.getElementById('notificationModal').classList.add('open'); }

async function sendNotification() {
    const title = document.getElementById('notifTitle').value.trim();
    const titleAr = document.getElementById('notifTitleAr').value.trim();
    const message = document.getElementById('notifMessage').value.trim();
    const messageAr = document.getElementById('notifMessageAr').value.trim();
    const type = document.getElementById('notifType').value;
    if (!title || !message) { showToast('أدخل العنوان والرسالة'); return; }
    try {
        const res = await fetch(`${API}/api/notifications/admin/send`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders() },
            body: JSON.stringify({ title, title_ar: titleAr, message, message_ar: messageAr, type }),
        });
        if (res.ok) { closeModal('notificationModal'); showToast('تم الإرسال ✓'); loadNotifications(); }
    } catch (e) { showToast('خطأ'); }
}

async function loadNews() {
    try {
        const res = await fetch(`${API}/api/news`, { headers: authHeaders() });
        const news = await res.json();
        if (news.length === 0) { document.getElementById('newsTable').innerHTML = '<div class="empty-state">لا توجد عروض</div>'; return; }
        let html = `<table><thead><tr><th>العنوان</th><th>النوع</th><th>الخصم</th><th>التاريخ</th><th>إجراءات</th></tr></thead><tbody>`;
        news.forEach(n => { html += `<tr><td>${n.title}</td><td>${n.type === 'offer' ? '🏷️ عرض' : '📰 خبر'}</td><td>${n.discount_percent > 0 ? n.discount_percent + '%' : '-'}</td><td>${new Date(n.created_at).toLocaleDateString('ar-EG')}</td><td><button class="btn-sm btn-cancel" onclick="deleteNews(${n.id})">حذف</button></td></tr>`; });
        html += '</tbody></table>';
        document.getElementById('newsTable').innerHTML = html;
    } catch (e) { console.error('News error:', e); }
}

function openCreateNews() { document.getElementById('newsModal').classList.add('open'); }

async function createNews() {
    const title = document.getElementById('newsTitle').value.trim();
    const titleAr = document.getElementById('newsTitleAr').value.trim();
    const content = document.getElementById('newsContent').value.trim();
    const contentAr = document.getElementById('newsContentAr').value.trim();
    const type = document.getElementById('newsType').value;
    const discount = parseInt(document.getElementById('newsDiscount').value) || 0;
    if (!title) { showToast('أدخل العنوان'); return; }
    try {
        const res = await fetch(`${API}/api/news`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders() },
            body: JSON.stringify({ title, title_ar: titleAr, content, content_ar: contentAr, type, discount_percent: discount }),
        });
        if (res.ok) { closeModal('newsModal'); showToast('تم الإنشاء ✓'); loadNews(); }
    } catch (e) { showToast('خطأ'); }
}

async function deleteNews(id) {
    if (!confirm('هل أنت متأكد من الحذف؟')) return;
    try {
        const res = await fetch(`${API}/api/news/${id}`, { method: 'DELETE', headers: authHeaders() });
        if (res.ok) { showToast('تم الحذف ✓'); loadNews(); }
    } catch (e) { showToast('خطأ'); }
}

function closeModal(id) { document.getElementById(id).classList.remove('open'); }

async function syncData() {
    showToast('جاري المزامنة...');
    try {
        const res = await fetch(`${API}/api/admin/sync`, { method: 'POST', headers: authHeaders() });
        if (res.ok) { showToast('تمت المزامنة ✓'); if (currentSection === 'dashboard') loadDashboard(); if (currentSection === 'products') loadProducts(); if (currentSection === 'inventory') loadInventory(); }
    } catch (e) { showToast('خطأ'); }
}

function showToast(message) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}
