var token = localStorage.getItem('admin_token') || '';
var currentSection = 'dashboard';
var editingProductId = null;
var editingBranchId = null;
var editingNewsId = null;
var debounceTimer = null;

document.addEventListener('DOMContentLoaded', function() {
    if (token) showDashboard();
    document.getElementById('loginPassword').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') login();
    });
    setupImageUpload();
});

function authHeaders() {
    return { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' };
}

async function login() {
    var username = document.getElementById('loginUsername').value.trim();
    var password = document.getElementById('loginPassword').value;
    var errorEl = document.getElementById('loginError');
    if (!username || !password) {
        errorEl.textContent = 'من فضلك أدخل جميع البيانات';
        errorEl.style.display = 'block';
        return;
    }
    try {
        var res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: username, password: password })
        });
        var data = await res.json();
        if (res.ok) {
            token = data.access_token;
            localStorage.setItem('admin_token', token);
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
    localStorage.removeItem('admin_token');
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
    document.querySelectorAll('.section').forEach(function(s) { s.style.display = 'none'; });
    var target = document.getElementById('section-' + section);
    if (target) target.style.display = 'block';
    document.querySelectorAll('.sidebar-nav button').forEach(function(b) { b.classList.remove('active'); });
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
        case 'customers': loadCustomers(); break;
        case 'categories': loadCategories(); break;
        case 'activity': loadActivityLog(); break;
    }
}

function showToast(message) {
    var existing = document.querySelector('.toast');
    if (existing) existing.remove();
    var toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(function() { toast.remove(); }, 3000);
}

function openModal(id) {
    var el = document.getElementById(id);
    if (el) el.classList.add('open');
}

function closeModal(id) {
    var el = document.getElementById(id);
    if (el) el.classList.remove('open');
}

function ensureModal(id) {
    var overlay = document.getElementById(id);
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = id;
    overlay.addEventListener('click', function(e) {
        if (e.target === overlay) closeModal(id);
    });
    document.body.appendChild(overlay);
    return overlay;
}

function setModalContent(id, html) {
    var overlay = ensureModal(id);
    overlay.innerHTML = '<div class="modal-content">' + html + '</div>';
    overlay.classList.add('open');
}

function escapeHtml(str) {
    if (!str) return '';
    var d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
}

function escapeAttr(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// === DASHBOARD ===

async function loadDashboard() {
    try {
        var res = await fetch('/api/admin/dashboard', { headers: authHeaders() });
        if (res.status === 401) { logout(); return; }
        var data = await res.json();
        var s = '';
        s += '<div class="stat-card"><div class="stat-icon"><i class="fa-solid fa-clipboard-list" style="color:var(--primary)"></i></div><div class="stat-value">' + data.total_orders + '</div><div class="stat-label">إجمالي الطلبات</div></div>';
        s += '<div class="stat-card stat-warning"><div class="stat-icon"><i class="fa-solid fa-clock" style="color:var(--warning)"></i></div><div class="stat-value">' + data.pending_orders + '</div><div class="stat-label">قيد الانتظار</div></div>';
        s += '<div class="stat-card"><div class="stat-icon"><i class="fa-solid fa-bag-shopping" style="color:var(--primary)"></i></div><div class="stat-value">' + data.total_products + '</div><div class="stat-label">المنتجات</div></div>';
        s += '<div class="stat-card"><div class="stat-icon"><i class="fa-solid fa-store" style="color:var(--primary)"></i></div><div class="stat-value">' + data.total_branches + '</div><div class="stat-label">الفروع</div></div>';
        s += '<div class="stat-card stat-danger"><div class="stat-icon"><i class="fa-solid fa-triangle-exclamation" style="color:var(--danger)"></i></div><div class="stat-value">' + (data.low_stock_count || 0) + '</div><div class="stat-label">مخزون منخفض</div></div>';
        s += '<div class="stat-card stat-danger"><div class="stat-icon"><i class="fa-solid fa-ban" style="color:var(--danger)"></i></div><div class="stat-value">' + (data.out_of_stock_count || 0) + '</div><div class="stat-label">نفذ المخزون</div></div>';
        document.getElementById('dashboardStats').innerHTML = s;
        if (data.recent_orders && data.recent_orders.length > 0) {
            document.getElementById('recentOrders').innerHTML = renderOrdersTable(data.recent_orders, false);
        } else {
            document.getElementById('recentOrders').innerHTML = emptyState('لا توجد طلبات حديثة');
        }
    } catch (e) {
        console.error('Dashboard error:', e);
    }
}

function statCard(icon, value, label) {
    return '<div class="stat-card"><div class="stat-icon">' + icon + '</div><div class="stat-value">' + value + '</div><div class="stat-label">' + label + '</div></div>';
}

function emptyState(msg) {
    return '<div class="empty-state">' + msg + '</div>';
}

// === ORDERS ===

async function loadOrders(status) {
    var filterEl = document.getElementById('orderStatusFilter');
    var statusVal = status || (filterEl ? filterEl.value : '');
    var url = '/api/admin/orders';
    if (statusVal) url += '?status=' + encodeURIComponent(statusVal);
    try {
        var res = await fetch(url, { headers: authHeaders() });
        if (res.status === 401) { logout(); return; }
        var orders = await res.json();
        renderOrdersSection(orders);
    } catch (e) {
        console.error('Orders error:', e);
    }
}

function renderOrdersSection(orders) {
    var container = document.getElementById('ordersTable');
    if (!orders.length) {
        container.innerHTML = emptyState('لا توجد طلبات');
        return;
    }
    container.innerHTML = renderOrdersTable(orders, true);
}

function renderOrdersTable(orders, withActions) {
    var SL = {
        pending: '⏳ معلق',
        confirmed: '✅ مؤكد',
        preparing: '👨‍🍳 قيد التحضير',
        ready: '📦 جاهز',
        delivered: '🚚 تم التوصيل',
        cancelled: '❌ ملغي'
    };
    var h = '<table><thead><tr>';
    h += '<th>رقم</th><th>العميل</th><th>الهاتف</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th>';
    if (withActions) h += '<th>إجراءات</th>';
    h += '</tr></thead><tbody>';
    orders.forEach(function(o) {
        h += '<tr>';
        h += '<td><strong>' + o.order_number + '</strong></td>';
        h += '<td>' + o.customer_name + '</td>';
        h += '<td>' + (o.customer_phone || '-') + '</td>';
        h += '<td>' + Number(o.total_amount).toFixed(2) + ' ج.م</td>';
        h += '<td><span class="status-badge status-' + o.status + '">' + (SL[o.status] || o.status) + '</span></td>';
        h += '<td>' + new Date(o.created_at).toLocaleDateString('ar-EG') + '</td>';
        if (withActions) h += '<td>' + renderOrderActions(o) + '</td>';
        h += '</tr>';
    });
    h += '</tbody></table>';
    return h;
}

function renderOrderActions(order) {
    var btns = [];
    if (order.status === 'pending') {
        btns.push('<button class="btn-sm btn-confirm" onclick="updateOrderStatus(' + order.id + ', \'confirmed\')">تأكيد</button>');
        btns.push('<button class="btn-sm btn-cancel" onclick="updateOrderStatus(' + order.id + ', \'cancelled\')">إلغاء</button>');
    } else if (order.status === 'confirmed') {
        btns.push('<button class="btn-sm btn-prepare" onclick="updateOrderStatus(' + order.id + ', \'preparing\')">تحضير</button>');
    } else if (order.status === 'preparing') {
        btns.push('<button class="btn-sm btn-ready" onclick="updateOrderStatus(' + order.id + ', \'ready\')">جاهز</button>');
    } else if (order.status === 'ready') {
        btns.push('<button class="btn-sm btn-deliver" onclick="updateOrderStatus(' + order.id + ', \'delivered\')">توصيل</button>');
    }
    btns.push('<button class="btn-sm btn-info" onclick="viewOrderDetail(' + order.id + ')">تفاصيل</button>');
    btns.push('<button class="btn-sm btn-cancel" onclick="deleteOrder(' + order.id + ')">حذف</button>');
    return btns.join(' ');
}

async function updateOrderStatus(orderId, status) {
    try {
        var res = await fetch('/api/admin/orders/' + orderId + '/status?status=' + encodeURIComponent(status), {
            method: 'PUT',
            headers: authHeaders()
        });
        if (res.ok) {
            showToast('تم تحديث الحالة');
            logActivity('تحديث حالة طلب', 'طلب #' + orderId + ' -> ' + status);
            if (currentSection === 'orders') loadOrders();
            if (currentSection === 'dashboard') loadDashboard();
        } else {
            showToast('خطأ في التحديث');
        }
    } catch (e) {
        showToast('خطأ في الاتصال');
    }
}

async function viewOrderDetail(orderId) {
    try {
        var res = await fetch('/api/admin/orders/' + orderId, { headers: authHeaders() });
        if (res.status === 401) { logout(); return; }
        var order = await res.json();
        var SL = {
            pending: '⏳ معلق', confirmed: '✅ مؤكد', preparing: '👨‍🍳 قيد التحضير',
            ready: '📦 جاهز', delivered: '🚚 تم التوصيل', cancelled: '❌ ملغي'
        };
        var ih = '';
        if (order.items && order.items.length > 0) {
            ih = '<table><thead><tr><th>المنتج</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>';
            order.items.forEach(function(item) {
                ih += '<tr><td>' + item.product_name + '</td>';
                ih += '<td>' + item.quantity + '</td>';
                ih += '<td>' + Number(item.unit_price).toFixed(2) + ' ج.م</td>';
                ih += '<td>' + Number(item.total_price).toFixed(2) + ' ج.م</td></tr>';
            });
            ih += '</tbody></table>';
        } else {
            ih = emptyState('لا توجد عناصر');
        }
        var html = '<h2>تفاصيل الطلب #' + order.order_number + '</h2>';
        html += '<div class="order-detail">';
        html += '<p><strong>العميل:</strong> ' + order.customer_name + '</p>';
        html += '<p><strong>الهاتف:</strong> ' + (order.customer_phone || '-') + '</p>';
        html += '<p><strong>العنوان:</strong> ' + (order.customer_address || '-') + '</p>';
        html += '<p><strong>المبلغ:</strong> ' + Number(order.total_amount).toFixed(2) + ' ج.م</p>';
        html += '<p><strong>الحالة:</strong> <span class="status-badge status-' + order.status + '">' + (SL[order.status] || order.status) + '</span></p>';
        html += '<p><strong>طريقة الدفع:</strong> ' + (order.payment_method || '-') + '</p>';
        html += '<p><strong>ملاحظات:</strong> ' + (order.notes || '-') + '</p>';
        html += '<p><strong>التاريخ:</strong> ' + new Date(order.created_at).toLocaleString('ar-EG') + '</p>';
        html += '<h3>العناصر</h3>' + ih;
        html += '</div>';
        html += '<div class="modal-actions"><button class="btn-secondary" onclick="closeModal(\'orderDetailModal\')">إغلاق</button></div>';
        setModalContent('orderDetailModal', html);
    } catch (e) {
        showToast('خطأ في تحميل التفاصيل');
    }
}

async function deleteOrder(orderId) {
    if (!confirm('هل أنت متأكد من حذف هذا الطلب؟')) return;
    try {
        var res = await fetch('/api/admin/orders/' + orderId, { method: 'DELETE', headers: authHeaders() });
        if (res.ok) {
            showToast('تم الحذف');
            if (currentSection === 'orders') loadOrders();
            if (currentSection === 'dashboard') loadDashboard();
        } else {
            showToast('خطأ في الحذف');
        }
    } catch (e) {
        showToast('خطأ في الاتصال');
    }
}

// === PRODUCTS ===

async function loadProducts(search) {
    var url = '/api/products';
    if (search) url += '?search=' + encodeURIComponent(search);
    try {
        var res = await fetch(url);
        var products = await res.json();
        renderProductsSection(products);
    } catch (e) {
        console.error('Products error:', e);
    }
}

function renderProductsSection(products) {
    var container = document.getElementById('productsTable');
    var html = '<div class="filter-bar">';
    html += '<button class="btn-primary" onclick="openAddProduct()" style="width:auto;padding:12px 24px;border-radius:10px">إضافة منتج جديد</button>';
    html += '<input type="text" id="productSearch" placeholder="بحث عن منتج..." oninput="handleProductSearch(this.value)" style="padding:10px;border:1px solid #ddd;border-radius:8px;width:300px;font-size:14px">';
    html += '</div>';
    if (!products.length) {
        html += emptyState('لا توجد منتجات');
        container.innerHTML = html;
        return;
    }
    html += '<table><thead><tr><th>الكود</th><th>الاسم</th><th>الفئة</th><th>السعر</th><th>المخزون</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>';
    products.forEach(function(p) {
        var stockBadge = p.in_stock
            ? '<span class="status-badge status-delivered">متوفر</span>'
            : '<span class="status-badge status-cancelled">نفذ</span>';
        html += '<tr>';
        html += '<td>' + (p.item_no || '-') + '</td>';
        html += '<td>' + (p.name_ar || p.name) + '</td>';
        html += '<td>' + (p.category_ar || p.category || '-') + '</td>';
        html += '<td>' + Number(p.price).toFixed(2) + ' ج.م</td>';
        html += '<td>' + (p.total_quantity || 0) + '</td>';
        html += '<td>' + stockBadge + '</td>';
        html += '<td>';
        html += '<button class="btn-sm btn-confirm" onclick="openEditProduct(' + p.id + ')">تعديل</button> ';
        html += '<button class="btn-sm btn-cancel" onclick="deleteProduct(' + p.id + ')">حذف</button>';
        html += '</td></tr>';
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

function handleProductSearch(value) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function() { loadProducts(value); }, 300);
}

function openAddProduct() {
    editingProductId = null;
    var html = '<h2>إضافة منتج جديد</h2>';
    html += formGroup('رقم الصنف', '<input type="text" id="prodItemNo" placeholder="رقم الصنف">');
    html += formGroup('الاسم (إنجليزي)', '<input type="text" id="prodName" placeholder="Product name">');
    html += formGroup('الاسم (عربي)', '<input type="text" id="prodNameAr" placeholder="الاسم بالعربي">');
    html += formGroup('الوصف (إنجليزي)', '<textarea id="prodDesc" placeholder="Description"></textarea>');
    html += formGroup('الوصف (عربي)', '<textarea id="prodDescAr" placeholder="الوصف بالعربي"></textarea>');
    html += formGroup('الفئة (إنجليزي)', '<input type="text" id="prodCategory" placeholder="Category">');
    html += formGroup('الفئة (عربي)', '<input type="text" id="prodCategoryAr" placeholder="الفئة بالعربي">');
    html += formGroup('السعر', '<input type="number" id="prodPrice" placeholder="0.00" step="0.01">');
    html += formGroup('وحدة القياس', '<input type="text" id="prodUnit" placeholder="كجم / قطعة">');
    html += imageUploadField();
    html += modalActions('closeModal(\'productModal\')', 'saveProduct()', 'حفظ');
    setModalContent('productModal', html);
}

async function openEditProduct(id) {
    try {
        var res = await fetch('/api/products');
        var products = await res.json();
        var product = products.find(function(p) { return p.id === id; });
        if (!product) { showToast('المنتج غير موجود'); return; }
        editingProductId = id;
        var html = '<h2>تعديل المنتج</h2>';
        html += formGroup('رقم الصنف', '<input type="text" id="prodItemNo" value="' + escapeAttr(product.item_no || '') + '" readonly>');
        html += formGroup('الاسم (إنجليزي)', '<input type="text" id="prodName" value="' + escapeAttr(product.name || '') + '">');
        html += formGroup('الاسم (عربي)', '<input type="text" id="prodNameAr" value="' + escapeAttr(product.name_ar || '') + '">');
        html += formGroup('الوصف (إنجليزي)', '<textarea id="prodDesc">' + escapeHtml(product.description || '') + '</textarea>');
        html += formGroup('الوصف (عربي)', '<textarea id="prodDescAr">' + escapeHtml(product.description_ar || '') + '</textarea>');
        html += formGroup('الفئة (إنجليزي)', '<input type="text" id="prodCategory" value="' + escapeAttr(product.category || '') + '">');
        html += formGroup('الفئة (عربي)', '<input type="text" id="prodCategoryAr" value="' + escapeAttr(product.category_ar || '') + '">');
        html += formGroup('السعر', '<input type="number" id="prodPrice" value="' + (product.price || 0) + '" step="0.01">');
        html += formGroup('وحدة القياس', '<input type="text" id="prodUnit" value="' + escapeAttr(product.unit_of_measure || '') + '">');
        html += imageUploadField(product.image_url);
        html += formGroup('الحالة', '<select id="prodIsActive"><option value="true"' + (product.is_active !== false ? ' selected' : '') + '>نشط</option><option value="false"' + (product.is_active === false ? ' selected' : '') + '>غير نشط</option></select>');
        html += modalActions('closeModal(\'productModal\')', 'saveProduct()', 'حفظ التعديلات');
        setModalContent('productModal', html);
    } catch (e) {
        showToast('خطأ في تحميل بيانات المنتج');
    }
}

async function saveProduct() {
    var payload = {
        item_no: document.getElementById('prodItemNo').value.trim(),
        name: document.getElementById('prodName').value.trim(),
        name_ar: document.getElementById('prodNameAr').value.trim(),
        description: document.getElementById('prodDesc').value.trim(),
        description_ar: document.getElementById('prodDescAr').value.trim(),
        category: document.getElementById('prodCategory').value.trim(),
        category_ar: document.getElementById('prodCategoryAr').value.trim(),
        price: parseFloat(document.getElementById('prodPrice').value) || 0,
        image_url: document.getElementById('prodImageUrl').value,
        unit_of_measure: document.getElementById('prodUnit').value.trim()
    };
    if (!payload.name && !payload.name_ar) { showToast('أدخل اسم المنتج'); return; }
    try {
        var res;
        if (editingProductId) {
            payload.is_active = document.getElementById('prodIsActive').value === 'true';
            res = await fetch('/api/admin/products/' + editingProductId, {
                method: 'PUT', headers: authHeaders(), body: JSON.stringify(payload)
            });
        } else {
            res = await fetch('/api/admin/products', {
                method: 'POST', headers: authHeaders(), body: JSON.stringify(payload)
            });
        }
        if (res.ok) {
            closeModal('productModal');
            showToast(editingProductId ? 'تم تحديث المنتج' : 'تمت إضافة المنتج');
            logActivity(editingProductId ? 'تعديل منتج' : 'إضافة منتج', payload.name_ar || payload.name);
            editingProductId = null;
            loadProducts();
        } else {
            var err = await res.json();
            showToast(err.detail || 'خطأ في الحفظ');
        }
    } catch (e) {
        showToast('خطأ في الاتصال');
    }
}

async function deleteProduct(id) {
    if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) return;
    try {
        var res = await fetch('/api/admin/products/' + id, { method: 'DELETE', headers: authHeaders() });
        if (res.ok) { showToast('تم الحذف'); logActivity('حذف منتج', 'ID: ' + id); loadProducts(); }
        else { showToast('خطأ في الحذف'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

function handleProductImageUpload(event) {
    var file = event.target.files[0];
    if (!file) return;
    var preview = document.getElementById('productImagePreview');
    preview.innerHTML = '<p>جاري الرفع...</p>';
    var formData = new FormData();
    formData.append('file', file);
    fetch('/api/upload', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + token },
        body: formData
    }).then(function(r) { return r.json(); })
    .then(function(data) {
        if (data.url) {
            document.getElementById('prodImageUrl').value = data.url;
            preview.innerHTML = '<img src="' + data.url + '" style="max-width:100%;border-radius:8px">';
            showToast('تم رفع الصورة');
        } else {
            preview.innerHTML = '<p>خطأ في الرفع</p>';
            showToast('خطأ في رفع الصورة');
        }
    }).catch(function() {
        preview.innerHTML = '<p>خطأ في الرفع</p>';
        showToast('خطأ في رفع الصورة');
    });
}

function setupImageUpload() {
    var area = document.getElementById('imageUploadArea');
    var input = document.getElementById('productImageInput');
    if (!area || !input) return;
    area.addEventListener('click', function() { input.click(); });
    area.addEventListener('dragover', function(e) { e.preventDefault(); area.classList.add('dragover'); });
    area.addEventListener('dragleave', function() { area.classList.remove('dragover'); });
    area.addEventListener('drop', function(e) {
        e.preventDefault();
        area.classList.remove('dragover');
        if (e.dataTransfer.files.length) { input.files = e.dataTransfer.files; handleProductImageUpload({ target: input }); }
    });
}

function previewImage(event) {
    var file = event.target.files[0];
    if (!file) return;
    var preview = document.getElementById('productImagePreview');
    var placeholder = document.getElementById('uploadPlaceholder');
    var reader = new FileReader();
    reader.onload = function(e) {
        if (preview) { preview.src = e.target.result; preview.style.display = 'block'; }
        if (placeholder) placeholder.style.display = 'none';
        uploadImageFile(file);
    };
    reader.readAsDataURL(file);
}

async function uploadImageFile(file) {
    var formData = new FormData();
    formData.append('file', file);
    try {
        var res = await fetch('/api/upload', { method: 'POST', body: formData });
        var data = await res.json();
        if (data.url) {
            var urlInput = document.getElementById('productImageUrl');
            if (urlInput) urlInput.value = data.url;
            showToast('تم رفع الصورة بنجاح');
        }
    } catch (e) { showToast('خطأ في رفع الصورة'); }
}

// === BRANCHES ===

async function loadBranches() {
    try {
        var res = await fetch('/api/branches');
        var branches = await res.json();
        renderBranchesSection(branches);
    } catch (e) { console.error('Branches error:', e); }
}

function renderBranchesSection(branches) {
    var container = document.getElementById('branchesTable');
    var html = '<div class="filter-bar"><button class="btn-primary" onclick="openAddBranch()" style="width:auto;padding:12px 24px;border-radius:10px">إضافة فرع جديد</button></div>';
    if (!branches.length) { html += emptyState('لا توجد فروع'); container.innerHTML = html; return; }
    html += '<table><thead><tr><th>الاسم</th><th>المدينة</th><th>العنوان</th><th>الهاتف</th><th>المنتجات</th><th>إجراءات</th></tr></thead><tbody>';
    branches.forEach(function(b) {
        html += '<tr>';
        html += '<td><strong>' + (b.name_ar || b.name) + '</strong></td>';
        html += '<td>' + (b.city || '-') + '</td>';
        html += '<td>' + (b.address || '-') + '</td>';
        html += '<td>' + (b.phone || '-') + '</td>';
        html += '<td>' + (b.products_count || 0) + '</td>';
        html += '<td><button class="btn-sm btn-confirm" onclick="openEditBranch(' + b.id + ')">تعديل</button> ';
        html += '<button class="btn-sm btn-cancel" onclick="deleteBranch(' + b.id + ')">حذف</button></td></tr>';
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

function openAddBranch() {
    editingBranchId = null;
    var html = '<h2>إضافة فرع جديد</h2>';
    html += formGroup('الاسم (إنجليزي)', '<input type="text" id="branchName" placeholder="Branch name">');
    html += formGroup('الاسم (عربي)', '<input type="text" id="branchNameAr" placeholder="الاسم بالعربي">');
    html += formGroup('المدينة', '<input type="text" id="branchCity" placeholder="المدينة">');
    html += formGroup('العنوان', '<input type="text" id="branchAddress" placeholder="العنوان التفصيلي">');
    html += formGroup('الهاتف', '<input type="text" id="branchPhone" placeholder="رقم الهاتف">');
    html += formGroup('خط العرض', '<input type="number" id="branchLat" placeholder="Latitude" step="any">');
    html += formGroup('خط الطول', '<input type="number" id="branchLng" placeholder="Longitude" step="any">');
    html += modalActions('closeModal(\'branchModal\')', 'saveBranch()', 'حفظ');
    setModalContent('branchModal', html);
}

async function openEditBranch(id) {
    try {
        var res = await fetch('/api/branches');
        var branches = await res.json();
        var branch = branches.find(function(b) { return b.id === id; });
        if (!branch) { showToast('الفرع غير موجود'); return; }
        editingBranchId = id;
        var html = '<h2>تعديل الفرع</h2>';
        html += formGroup('الاسم (إنجليزي)', '<input type="text" id="branchName" value="' + escapeAttr(branch.name || '') + '">');
        html += formGroup('الاسم (عربي)', '<input type="text" id="branchNameAr" value="' + escapeAttr(branch.name_ar || '') + '">');
        html += formGroup('المدينة', '<input type="text" id="branchCity" value="' + escapeAttr(branch.city || '') + '">');
        html += formGroup('العنوان', '<input type="text" id="branchAddress" value="' + escapeAttr(branch.address || '') + '">');
        html += formGroup('الهاتف', '<input type="text" id="branchPhone" value="' + escapeAttr(branch.phone || '') + '">');
        html += formGroup('خط العرض', '<input type="number" id="branchLat" value="' + (branch.latitude || '') + '" step="any">');
        html += formGroup('خط الطول', '<input type="number" id="branchLng" value="' + (branch.longitude || '') + '" step="any">');
        html += formGroup('الحالة', '<select id="branchIsActive"><option value="true"' + (branch.is_active !== false ? ' selected' : '') + '>نشط</option><option value="false"' + (branch.is_active === false ? ' selected' : '') + '>غير نشط</option></select>');
        html += modalActions('closeModal(\'branchModal\')', 'saveBranch()', 'حفظ التعديلات');
        setModalContent('branchModal', html);
    } catch (e) { showToast('خطأ في تحميل بيانات الفرع'); }
}

async function saveBranch() {
    var payload = {
        name: document.getElementById('branchName').value.trim(),
        name_ar: document.getElementById('branchNameAr').value.trim(),
        city: document.getElementById('branchCity').value.trim(),
        address: document.getElementById('branchAddress').value.trim(),
        phone: document.getElementById('branchPhone').value.trim(),
        latitude: parseFloat(document.getElementById('branchLat').value) || null,
        longitude: parseFloat(document.getElementById('branchLng').value) || null
    };
    if (!payload.name && !payload.name_ar) { showToast('أدخل اسم الفرع'); return; }
    try {
        var res;
        if (editingBranchId) {
            payload.is_active = document.getElementById('branchIsActive').value === 'true';
            res = await fetch('/api/admin/branches/' + editingBranchId, {
                method: 'PUT', headers: authHeaders(), body: JSON.stringify(payload)
            });
        } else {
            res = await fetch('/api/admin/branches', {
                method: 'POST', headers: authHeaders(), body: JSON.stringify(payload)
            });
        }
        if (res.ok) {
            closeModal('branchModal');
            showToast(editingBranchId ? 'تم تحديث الفرع' : 'تمت إضافة الفرع');
            logActivity(editingBranchId ? 'تعديل فرع' : 'إضافة فرع', payload.name_ar || payload.name);
            editingBranchId = null;
            loadBranches();
        } else {
            var err = await res.json();
            showToast(err.detail || 'خطأ في الحفظ');
        }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

async function deleteBranch(id) {
    if (!confirm('هل أنت متأكد من حذف هذا الفرع؟')) return;
    try {
        var res = await fetch('/api/admin/branches/' + id, { method: 'DELETE', headers: authHeaders() });
        if (res.ok) { showToast('تم الحذف'); loadBranches(); }
        else { showToast('خطأ في الحذف'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

// === INVENTORY ===

async function loadInventory() {
    var select = document.getElementById('inventoryBranchFilter');
    if (select && select.options.length <= 1) {
        try {
            var res = await fetch('/api/branches');
            var branches = await res.json();
            branches.forEach(function(b) {
                var opt = document.createElement('option');
                opt.value = b.id;
                opt.textContent = b.name_ar || b.name;
                select.appendChild(opt);
            });
        } catch (e) { console.error('Inventory branch load error:', e); }
    }
    var branchId = select ? select.value : '';
    if (branchId) loadBranchInventory(branchId);
}

async function loadBranchInventory(branchId) {
    var dataContainer = document.getElementById('inventoryTable');
    if (!branchId) { dataContainer.innerHTML = ''; return; }
    try {
        var res = await fetch('/api/branches/' + branchId + '/inventory', { headers: authHeaders() });
        var inventory = await res.json();
        if (!inventory.length) { dataContainer.innerHTML = emptyState('لا يوجد مخزون لهذا الفرع'); return; }
        var html = '<table><thead><tr><th>المنتج</th><th>الكود</th><th>المتوفر</th><th>محجوز</th><th>الإجمالي</th><th>السعر</th><th>آخر مزامنة</th><th>تحديث</th></tr></thead><tbody>';
        inventory.forEach(function(inv) {
            var qtyClass = inv.quantity === 0 ? 'status-cancelled' : inv.quantity <= 5 ? 'status-pending' : 'status-delivered';
            html += '<tr>';
            html += '<td>' + (inv.product_name_ar || inv.product_name) + '</td>';
            html += '<td>' + (inv.item_no || '-') + '</td>';
            html += '<td><span class="status-badge ' + qtyClass + '">' + inv.quantity + '</span></td>';
            html += '<td>' + inv.reserved + '</td>';
            html += '<td>' + inv.total + '</td>';
            html += '<td>' + Number(inv.price).toFixed(2) + ' ج.م</td>';
            html += '<td>' + (inv.last_synced ? new Date(inv.last_synced).toLocaleString('ar-EG') : '-') + '</td>';
            html += '<td><button class="btn-sm btn-confirm" onclick="showUpdateInventory(' + branchId + ',' + inv.product_id + ',' + inv.quantity + ')">تحديث</button></td>';
            html += '</tr>';
        });
        html += '</tbody></table>';
        dataContainer.innerHTML = html;
    } catch (e) { dataContainer.innerHTML = emptyState('خطأ في تحميل المخزون'); }
}

function showUpdateInventory(branchId, productId, currentQty) {
    var html = '<h2>تحديث المخزون</h2>';
    html += formGroup('الكمية الجديدة', '<input type="number" id="invQuantity" value="' + currentQty + '" min="0">');
    html += modalActions('closeModal(\'inventoryModal\')', 'saveInventory(' + branchId + ',' + productId + ')', 'حفظ');
    setModalContent('inventoryModal', html);
}

async function saveInventory(branchId, productId) {
    var quantity = parseInt(document.getElementById('invQuantity').value);
    if (isNaN(quantity) || quantity < 0) { showToast('أدخل كمية صالحة'); return; }
    try {
        var res = await fetch('/api/admin/inventory', {
            method: 'POST', headers: authHeaders(),
            body: JSON.stringify({ branch_id: branchId, product_id: productId, quantity: quantity })
        });
        if (res.ok) {
            closeModal('inventoryModal');
            showToast('تم تحديث المخزون');
            loadBranchInventory(branchId);
        } else { showToast('خطأ في التحديث'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

// === CUSTOMERS ===

async function loadCustomers() {
    try {
        var res = await fetch('/api/admin/customers', { headers: authHeaders() });
        if (res.status === 401) { logout(); return; }
        var customers = await res.json();
        var container = document.getElementById('customersTable');
        if (!container) return;
        if (!customers.length) { container.innerHTML = emptyState('لا يوجد عملاء'); return; }
        var html = '<table><thead><tr><th>الاسم</th><th>الهاتف</th><th>الطلبات</th><th>الحالة</th><th>التسجيل</th><th>إجراءات</th></tr></thead><tbody>';
        customers.forEach(function(c) {
            html += '<tr>';
            html += '<td>' + (c.name || '-') + '</td>';
            html += '<td>' + (c.phone || '-') + '</td>';
            html += '<td>' + (c.orders_count || 0) + '</td>';
            html += '<td>' + (c.is_active ? '<span class="status-badge status-delivered">نشط</span>' : '<span class="status-badge status-cancelled">غير نشط</span>') + '</td>';
            html += '<td>' + new Date(c.created_at).toLocaleDateString('ar-EG') + '</td>';
            html += '<td><button class="btn-sm btn-cancel" onclick="deleteCustomer(' + c.id + ')">حذف</button></td>';
            html += '</tr>';
        });
        html += '</tbody></table>';
        container.innerHTML = html;
    } catch (e) { console.error('Customers error:', e); }
}

async function deleteCustomer(id) {
    if (!confirm('هل أنت متأكد من حذف هذا العميل؟')) return;
    try {
        var res = await fetch('/api/admin/customers/' + id, { method: 'DELETE', headers: authHeaders() });
        if (res.ok) { showToast('تم الحذف'); loadCustomers(); }
        else { showToast('خطأ في الحذف'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

// === REVIEWS ===

async function loadReviews() {
    try {
        var res = await fetch('/api/admin/reviews', { headers: authHeaders() });
        if (res.status === 401) { logout(); return; }
        var reviews = await res.json();
        renderReviewsSection(reviews);
    } catch (e) { console.error('Reviews error:', e); }
}

function renderReviewsSection(reviews) {
    var container = document.getElementById('reviewsTable');
    if (!reviews.length) { container.innerHTML = emptyState('لا توجد تقييمات'); return; }
    var html = '<table><thead><tr><th>المنتج</th><th>العميل</th><th>التقييم</th><th>التعليق</th><th>الحالة</th><th>التاريخ</th><th>إجراءات</th></tr></thead><tbody>';
    reviews.forEach(function(r) {
        var stars = '';
        for (var i = 0; i < 5; i++) stars += i < r.rating ? '★' : '☆';
        html += '<tr>';
        html += '<td>' + (r.product_name || '-') + '</td>';
        html += '<td>' + (r.customer_name || '-') + '</td>';
        html += '<td style="color:#f5a623">' + stars + ' (' + r.rating + ')</td>';
        html += '<td>' + (r.comment || '-') + '</td>';
        html += '<td>' + (r.is_approved ? '<span class="status-badge status-delivered">معتمد</span>' : '<span class="status-badge status-pending">بانتظار الاعتماد</span>') + '</td>';
        html += '<td>' + new Date(r.created_at).toLocaleDateString('ar-EG') + '</td>';
        html += '<td>';
        if (!r.is_approved) html += '<button class="btn-sm btn-confirm" onclick="approveReview(' + r.id + ')">اعتماد</button> ';
        html += '<button class="btn-sm btn-cancel" onclick="deleteReview(' + r.id + ')">حذف</button>';
        html += '</td></tr>';
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function approveReview(id) {
    try {
        var res = await fetch('/api/admin/reviews/' + id + '/approve', { method: 'PUT', headers: authHeaders() });
        if (res.ok) { showToast('تم اعتماد التقييم'); loadReviews(); }
        else { showToast('خطأ في الاعتماد'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

async function deleteReview(id) {
    if (!confirm('هل أنت متأكد من حذف هذا التقييم؟')) return;
    try {
        var res = await fetch('/api/admin/reviews/' + id, { method: 'DELETE', headers: authHeaders() });
        if (res.ok) { showToast('تم الحذف'); loadReviews(); }
        else { showToast('خطأ في الحذف'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

// === NOTIFICATIONS ===

async function loadNotifications() {
    try {
        var res = await fetch('/api/notifications/admin/all', { headers: authHeaders() });
        if (res.status === 401) { logout(); return; }
        var notifs = await res.json();
        var container = document.getElementById('notificationsTable');
        if (!notifs.length) { container.innerHTML = emptyState('لا توجد إشعارات'); return; }
        var html = '<table><thead><tr><th>العنوان</th><th>النوع</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>';
        notifs.forEach(function(n) {
            var typeBadge = n.type === 'alert'
                ? '<span class="status-badge status-cancelled">' + n.type + '</span>'
                : '<span class="status-badge status-confirmed">' + n.type + '</span>';
            html += '<tr>';
            html += '<td>' + (n.title_ar || n.title) + '</td>';
            html += '<td>' + typeBadge + '</td>';
            html += '<td>' + new Date(n.created_at).toLocaleDateString('ar-EG') + '</td>';
            html += '<td>' + (n.is_read ? '✅ مقروء' : '🔴 جديد') + '</td>';
            html += '</tr>';
        });
        html += '</tbody></table>';
        container.innerHTML = html;
    } catch (e) { console.error('Notifications error:', e); }
}

function openSendNotification() { openModal('notificationModal'); }

async function sendNotification() {
    var title = document.getElementById('notifTitle').value.trim();
    var titleAr = document.getElementById('notifTitleAr').value.trim();
    var message = document.getElementById('notifMessage').value.trim();
    var messageAr = document.getElementById('notifMessageAr').value.trim();
    var type = document.getElementById('notifType').value;
    if (!title || !message) { showToast('أدخل العنوان والرسالة'); return; }
    try {
        var res = await fetch('/api/notifications/admin/send', {
            method: 'POST', headers: authHeaders(),
            body: JSON.stringify({ title: title, title_ar: titleAr, message: message, message_ar: messageAr, type: type })
        });
        if (res.ok) {
            closeModal('notificationModal');
            showToast('تم الإرسال');
            document.getElementById('notifTitle').value = '';
            document.getElementById('notifTitleAr').value = '';
            document.getElementById('notifMessage').value = '';
            document.getElementById('notifMessageAr').value = '';
            loadNotifications();
        } else { showToast('خطأ في الإرسال'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

// === NEWS ===

async function loadNews() {
    try {
        var res = await fetch('/api/news/all', { headers: authHeaders() });
        if (res.status === 401) { logout(); return; }
        var news = await res.json();
        renderNewsSection(news);
    } catch (e) { console.error('News error:', e); }
}

function renderNewsSection(news) {
    var container = document.getElementById('newsTable');
    if (!news.length) { container.innerHTML = emptyState('لا توجد عروض أو أخبار'); return; }
    var html = '<table><thead><tr><th>العنوان</th><th>النوع</th><th>الخصم</th><th>التاريخ</th><th>إجراءات</th></tr></thead><tbody>';
    news.forEach(function(n) {
        html += '<tr>';
        html += '<td>' + (n.title || '-') + '</td>';
        html += '<td>' + (n.type === 'offer' ? '🏷️ عرض' : '📰 خبر') + '</td>';
        html += '<td>' + (n.discount_percent > 0 ? n.discount_percent + '%' : '-') + '</td>';
        html += '<td>' + new Date(n.created_at).toLocaleDateString('ar-EG') + '</td>';
        html += '<td><button class="btn-sm btn-confirm" onclick="openEditNews(' + n.id + ')">تعديل</button> ';
        html += '<button class="btn-sm btn-cancel" onclick="deleteNews(' + n.id + ')">حذف</button></td></tr>';
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

function openAddNews() {
    editingNewsId = null;
    var html = '<h2>إضافة عرض / خبر جديد</h2>';
    html += formGroup('العنوان (إنجليزي)', '<input type="text" id="newsTitle" placeholder="Title">');
    html += formGroup('العنوان (عربي)', '<input type="text" id="newsTitleAr" placeholder="العنوان بالعربي">');
    html += formGroup('المحتوى (إنجليزي)', '<textarea id="newsContent" placeholder="Content"></textarea>');
    html += formGroup('المحتوى (عربي)', '<textarea id="newsContentAr" placeholder="المحتوى بالعربي"></textarea>');
    html += formGroup('النوع', '<select id="newsType"><option value="offer">عرض</option><option value="news">خبر</option></select>');
    html += formGroup('نسبة الخصم %', '<input type="number" id="newsDiscount" value="0" min="0" max="100">');
    html += modalActions('closeModal(\'newsModal\')', 'saveNews()', 'حفظ');
    setModalContent('newsModal', html);
}

async function openEditNews(id) {
    try {
        var res = await fetch('/api/news/all', { headers: authHeaders() });
        var news = await res.json();
        var item = news.find(function(n) { return n.id === id; });
        if (!item) { showToast('الخبر غير موجود'); return; }
        editingNewsId = id;
        var html = '<h2>تعديل العرض / الخبر</h2>';
        html += formGroup('العنوان (إنجليزي)', '<input type="text" id="newsTitle" value="' + escapeAttr(item.title || '') + '">');
        html += formGroup('العنوان (عربي)', '<input type="text" id="newsTitleAr" value="' + escapeAttr(item.title_ar || '') + '">');
        html += formGroup('المحتوى (إنجليزي)', '<textarea id="newsContent">' + escapeHtml(item.content || '') + '</textarea>');
        html += formGroup('المحتوى (عربي)', '<textarea id="newsContentAr">' + escapeHtml(item.content_ar || '') + '</textarea>');
        html += formGroup('النوع', '<select id="newsType"><option value="offer"' + (item.type === 'offer' ? ' selected' : '') + '>عرض</option><option value="news"' + (item.type === 'news' ? ' selected' : '') + '>خبر</option></select>');
        html += formGroup('نسبة الخصم %', '<input type="number" id="newsDiscount" value="' + (item.discount_percent || 0) + '" min="0" max="100">');
        html += formGroup('الحالة', '<select id="newsIsActive"><option value="true"' + (item.is_active !== false ? ' selected' : '') + '>نشط</option><option value="false"' + (item.is_active === false ? ' selected' : '') + '>غير نشط</option></select>');
        html += modalActions('closeModal(\'newsModal\')', 'saveNews()', 'حفظ التعديلات');
        setModalContent('newsModal', html);
    } catch (e) { showToast('خطأ في تحميل البيانات'); }
}

async function saveNews() {
    var payload = {
        title: document.getElementById('newsTitle').value.trim(),
        title_ar: document.getElementById('newsTitleAr').value.trim(),
        content: document.getElementById('newsContent').value.trim(),
        content_ar: document.getElementById('newsContentAr').value.trim(),
        type: document.getElementById('newsType').value,
        discount_percent: parseInt(document.getElementById('newsDiscount').value) || 0
    };
    if (!payload.title && !payload.title_ar) { showToast('أدخل العنوان'); return; }
    try {
        var res;
        if (editingNewsId) {
            payload.is_active = document.getElementById('newsIsActive').value === 'true';
            res = await fetch('/api/admin/news/' + editingNewsId, {
                method: 'PUT', headers: authHeaders(), body: JSON.stringify(payload)
            });
        } else {
            res = await fetch('/api/news', {
                method: 'POST', headers: authHeaders(), body: JSON.stringify(payload)
            });
        }
        if (res.ok) {
            closeModal('newsModal');
            showToast(editingNewsId ? 'تم التحديث' : 'تمت الإضافة');
            editingNewsId = null;
            loadNews();
        } else {
            var err = await res.json();
            showToast(err.detail || 'خطأ في الحفظ');
        }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

async function deleteNews(id) {
    if (!confirm('هل أنت متأكد من الحذف؟')) return;
    try {
        var res = await fetch('/api/news/' + id, { method: 'DELETE', headers: authHeaders() });
        if (res.ok) { showToast('تم الحذف'); loadNews(); }
        else { showToast('خطأ في الحذف'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

// === REPORTS ===

async function loadReports() {
    try {
        var results = await Promise.all([
            fetch('/api/reports/overview', { headers: authHeaders() }),
            fetch('/api/reports/sales/daily?days=7', { headers: authHeaders() }),
            fetch('/api/reports/products/top?limit=10', { headers: authHeaders() }),
            fetch('/api/reports/branches/performance', { headers: authHeaders() })
        ]);
        var overview = await results[0].json();
        var daily = await results[1].json();
        var topProducts = await results[2].json();
        var branchPerf = await results[3].json();

        var rs = '';
        rs += statCard('💰', Number(overview.today_sales || 0).toFixed(0), 'مبيعات اليوم (ج.م)');
        rs += statCard('📦', overview.today_orders || 0, 'طلبات اليوم');
        rs += statCard('📅', Number(overview.month_sales || 0).toFixed(0), 'مبيعات الشهر (ج.م)');
        rs += statCard('📋', overview.month_orders || 0, 'طلبات الشهر');
        rs += statCard('⚠️', overview.low_stock_count || 0, 'مخزون منخفض');
        rs += statCard('🍪', overview.total_products || 0, 'إجمالي المنتجات');
        document.getElementById('reportStats').innerHTML = rs;

        var dailyHtml = '';
        if (daily.length) {
            dailyHtml = '<table><thead><tr><th>التاريخ</th><th>المبيعات</th><th>عدد الطلبات</th></tr></thead><tbody>';
            daily.forEach(function(d) {
                dailyHtml += '<tr><td>' + d.date + '</td><td>' + Number(d.total_sales).toFixed(2) + ' ج.م</td><td>' + d.order_count + '</td></tr>';
            });
            dailyHtml += '</tbody></table>';
        } else { dailyHtml = emptyState('لا توجد بيانات مبيعات'); }
        document.getElementById('dailySalesChart').innerHTML = dailyHtml;

        var topHtml = '';
        if (topProducts.length) {
            topHtml = '<table><thead><tr><th>#</th><th>المنتج</th><th>الكمية المباعة</th><th>الإيراد</th></tr></thead><tbody>';
            topProducts.forEach(function(p, i) {
                topHtml += '<tr><td>' + (i + 1) + '</td><td>' + (p.product_name || '-') + '</td><td>' + p.total_quantity + '</td><td>' + Number(p.total_revenue).toFixed(2) + ' ج.م</td></tr>';
            });
            topHtml += '</tbody></table>';
        } else { topHtml = emptyState('لا توجد بيانات'); }
        document.getElementById('topProducts').innerHTML = topHtml;

        var branchHtml = '';
        if (branchPerf.length) {
            branchHtml = '<table><thead><tr><th>الفرع</th><th>المبيعات</th><th>عدد الطلبات</th></tr></thead><tbody>';
            branchPerf.forEach(function(b) {
                branchHtml += '<tr><td>' + (b.branch_name || '-') + '</td><td>' + Number(b.total_sales).toFixed(2) + ' ج.م</td><td>' + b.order_count + '</td></tr>';
            });
            branchHtml += '</tbody></table>';
        } else { branchHtml = emptyState('لا توجد بيانات'); }
        document.getElementById('branchPerformance').innerHTML = branchHtml;
    } catch (e) { console.error('Reports error:', e); }
}

// === SYNC ===

async function syncData() {
    showToast('جاري المزامنة...');
    try {
        var res = await fetch('/api/admin/sync', { method: 'POST', headers: authHeaders() });
        if (res.ok) {
            showToast('تمت المزامنة بنجاح');
            logActivity('مزامنة البيانات', 'تمت المزامنة بنجاح');
            if (currentSection === 'dashboard') loadDashboard();
            if (currentSection === 'products') loadProducts();
            if (currentSection === 'inventory') loadInventory();
        } else { showToast('خطأ في المزامنة'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

// === FORM HELPERS ===

function formGroup(label, inputHtml) {
    return '<div class="form-group"><label>' + label + '</label>' + inputHtml + '</div>';
}

function imageUploadField(existingUrl) {
    var previewContent = existingUrl ? '<img src="' + existingUrl + '" style="max-width:100%;border-radius:8px">' : '';
    var html = '<div class="form-group"><label>صورة المنتج</label>';
    html += '<div class="upload-area" id="productUploadArea" onclick="document.getElementById(\'productFileInput\').click()">';
    html += '<input type="file" id="productFileInput" accept="image/*" style="display:none" onchange="handleProductImageUpload(event)">';
    html += '<div id="productImagePreview">' + previewContent + '</div>';
    html += '<p>اضغط لرفع صورة</p>';
    html += '</div>';
    html += '<input type="hidden" id="prodImageUrl" value="' + (existingUrl || '') + '">';
    html += '</div>';
    return html;
}

function modalActions(cancelAction, saveAction, saveLabel) {
    return '<div class="modal-actions">' +
        '<button class="btn-secondary" onclick="' + cancelAction + '">إلغاء</button>' +
        '<button class="btn-primary" onclick="' + saveAction + '">' + saveLabel + '</button>' +
        '</div>';
}

// === CATEGORIES ===
async function loadCategories() {
    try {
        var res = await fetch('/api/admin/categories/list', { headers: authHeaders() });
        if (res.status === 401) { logout(); return; }
        var cats = await res.json();
        var container = document.getElementById('categoriesTable');
        if (!container) return;
        if (!cats.length) { container.innerHTML = emptyState('لا توجد أقسام'); return; }
        var html = '<table><thead><tr><th>الاسم عربي</th><th>الاسم إنجليزي</th><th>الترتيب</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>';
        cats.forEach(function(c) {
            html += '<tr>';
            html += '<td>' + (c.name_ar || '-') + '</td>';
            html += '<td>' + (c.name || '-') + '</td>';
            html += '<td>' + c.sort_order + '</td>';
            html += '<td>' + (c.is_active ? '<span class="badge badge-active">نشط</span>' : '<span class="badge badge-inactive">غير نشط</span>') + '</td>';
            html += '<td><div class="action-btns">';
            html += '<button class="btn-icon edit" onclick="openEditCategory(' + c.id + ', \'' + escapeAttr(c.name) + '\', \'' + escapeAttr(c.name_ar) + '\', ' + c.sort_order + ')" title="تعديل"><i class="fa-solid fa-pen"></i></button>';
            html += '<button class="btn-icon delete" onclick="deleteCategory(' + c.id + ')" title="حذف"><i class="fa-solid fa-trash"></i></button>';
            html += '</div></td>';
            html += '</tr>';
        });
        html += '</tbody></table>';
        container.innerHTML = html;
    } catch (e) { console.error('Categories error:', e); }
}

function openAddCategory() {
    var html = '<h2>إضافة قسم جديد</h2>';
    html += formGroup('الاسم (إنجليزي)', '<input type="text" id="catName" placeholder="Category name">');
    html += formGroup('الاسم (عربي)', '<input type="text" id="catNameAr" placeholder="اسم القسم بالعربي">');
    html += formGroup('الترتيب', '<input type="number" id="catSortOrder" value="0" min="0">');
    html += modalActions('closeModal(\'categoryModal\')', 'saveCategory()', 'حفظ');
    setModalContent('categoryModal', html);
}

function openEditCategory(id, name, nameAr, sortOrder) {
    var html = '<h2>تعديل القسم</h2>';
    html += '<input type="hidden" id="catEditId" value="' + id + '">';
    html += formGroup('الاسم (إنجليزي)', '<input type="text" id="catName" value="' + name + '">');
    html += formGroup('الاسم (عربي)', '<input type="text" id="catNameAr" value="' + nameAr + '">');
    html += formGroup('الترتيب', '<input type="number" id="catSortOrder" value="' + sortOrder + '" min="0">');
    html += modalActions('closeModal(\'categoryModal\')', 'saveCategory()', 'حفظ التعديلات');
    setModalContent('categoryModal', html);
}

async function saveCategory() {
    var editId = document.getElementById('catEditId');
    var payload = {
        name: document.getElementById('catName').value.trim(),
        name_ar: document.getElementById('catNameAr').value.trim(),
        sort_order: parseInt(document.getElementById('catSortOrder').value) || 0
    };
    if (!payload.name && !payload.name_ar) { showToast('أدخل اسم القسم'); return; }
    try {
        var res;
        if (editId) {
            res = await fetch('/api/admin/categories/' + editId.value, { method: 'PUT', headers: authHeaders(), body: JSON.stringify(payload) });
        } else {
            res = await fetch('/api/admin/categories', { method: 'POST', headers: authHeaders(), body: JSON.stringify(payload) });
        }
        if (res.ok) {
            closeModal('categoryModal');
            showToast(editId ? 'تم تحديث القسم' : 'تمت إضافة القسم');
            logActivity(editId ? 'تعديل قسم' : 'إضافة قسم', payload.name_ar || payload.name);
            loadCategories();
        } else { showToast('خطأ في الحفظ'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

async function deleteCategory(id) {
    if (!confirm('هل أنت متأكد من حذف هذا القسم؟')) return;
    try {
        var res = await fetch('/api/admin/categories/' + id, { method: 'DELETE', headers: authHeaders() });
        if (res.ok) { showToast('تم الحذف'); loadCategories(); }
        else { showToast('خطأ في الحذف'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
}

// === IMPORT PRODUCTS FROM EXCEL ===
async function importProducts(event) {
    var file = event.target.files[0];
    if (!file) return;
    var formData = new FormData();
    formData.append('file', file);
    try {
        var res = await fetch('/api/admin/import/products', { method: 'POST', headers: { 'Authorization': 'Bearer ' + token }, body: formData });
        var data = await res.json();
        if (res.ok) {
            showToast(data.message);
            loadProducts();
        } else { showToast(data.detail || 'خطأ في الاستيراد'); }
    } catch (e) { showToast('خطأ في الاتصال'); }
    event.target.value = '';
}

// === DARK MODE ===
function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    var isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem('admin_dark_mode', isDark ? '1' : '0');
    var icon = document.querySelector('.theme-toggle i');
    if (icon) icon.className = isDark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
}

(function() {
    if (localStorage.getItem('admin_dark_mode') === '1') {
        document.body.classList.add('dark-mode');
    }
})();

// === AUTO REFRESH ===
var autoRefreshInterval = null;

function toggleAutoRefresh() {
    var btn = document.getElementById('autoRefreshBtn');
    if (autoRefreshInterval) {
        clearInterval(autoRefreshInterval);
        autoRefreshInterval = null;
        btn.innerHTML = '<i class="fa-solid fa-rotate"></i> تحديث تلقائي';
        btn.style.background = '';
    } else {
        autoRefreshInterval = setInterval(function() {
            if (currentSection === 'dashboard') loadDashboard();
            else if (currentSection === 'orders') loadOrders();
        }, 30000);
        btn.innerHTML = '<i class="fa-solid fa-pause"></i> إيقاف التحديث';
        btn.style.background = 'var(--success)';
        showToast('تم تفعيل التحديث التلقائي (30 ثانية)');
    }
}

// === ADMIN CLOCK ===
function updateClock() {
    var el = document.getElementById('adminClock');
    if (!el) return;
    var now = new Date();
    el.textContent = now.toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }) + ' - ' + now.toLocaleDateString('ar-EG');
}
setInterval(updateClock, 1000);
updateClock();

// === SALES CHART ===
async function loadSalesChart() {
    try {
        var res = await fetch('/api/admin/sales-chart?days=7', { headers: authHeaders() });
        if (res.status === 401) { logout(); return; }
        var data = await res.json();
        var container = document.getElementById('salesChart');
        if (!container) return;
        if (!data.length || data.every(function(d) { return d.sales === 0; })) {
            container.innerHTML = '<div class="empty-state" style="padding:20px">لا توجد بيانات مبيعات</div>';
            return;
        }
        var maxVal = Math.max.apply(null, data.map(function(d) { return d.sales; }));
        var html = '<div class="chart-bars">';
        data.forEach(function(d) {
            var h = maxVal > 0 ? Math.max(d.percentage, 3) : 3;
            html += '<div class="chart-bar-col">';
            html += '<div class="chart-value">' + Number(d.sales).toFixed(0) + '</div>';
            html += '<div class="chart-bar" style="height:' + h + '%"></div>';
            html += '<div class="chart-label">' + d.date + '</div>';
            html += '</div>';
        });
        html += '</div>';
        container.innerHTML = html;
    } catch (e) { console.error('Sales chart error:', e); }
}

// === LOW STOCK ALERTS ===
async function loadLowStockAlerts() {
    try {
        var res = await fetch('/api/admin/low-stock?threshold=10', { headers: authHeaders() });
        if (res.status === 401) return;
        var data = await res.json();
        var container = document.getElementById('lowStockAlerts');
        if (!container) return;
        if (!data.length) {
            container.innerHTML = '<div class="empty-state" style="padding:20px"><i class="fa-solid fa-check-circle" style="color:var(--success);font-size:24px"></i><br>جميع المنتجات متوفرة</div>';
            return;
        }
        var html = '<div class="alert-list">';
        data.slice(0, 8).forEach(function(item) {
            var color = item.quantity === 0 ? 'var(--danger)' : 'var(--warning)';
            html += '<div class="alert-item">';
            html += '<div class="alert-dot" style="background:' + color + '"></div>';
            html += '<div class="alert-text">';
            html += '<strong>' + (item.product_name || '-') + '</strong>';
            html += '<small>' + (item.branch_name || '') + ' - الكمية: ' + item.quantity + '</small>';
            html += '</div>';
            html += '</div>';
        });
        html += '</div>';
        if (data.length > 8) html += '<div style="text-align:center;margin-top:8px;font-size:13px;color:var(--text-light)">+ ' + (data.length - 8) + ' منتج آخر</div>';
        container.innerHTML = html;
    } catch (e) { console.error('Low stock error:', e); }
}

// === SYSTEM INFO ===
async function loadSystemInfo() {
    try {
        var res = await fetch('/api/admin/system-info', { headers: authHeaders() });
        if (res.status === 401) return;
        var data = await res.json();
        var container = document.getElementById('systemInfo');
        if (!container) return;
        var html = '<div class="sysinfo-grid">';
        html += sysInfoItem('fa-solid fa-database', 'قاعدة البيانات', data.database);
        html += sysInfoItem('fa-solid fa-code', 'Python', data.python_version);
        html += sysInfoItem('fa-solid fa-box', 'المنتجات', data.active_products + ' / ' + data.total_products);
        html += sysInfoItem('fa-solid fa-store', 'الفروع', data.active_branches + ' / ' + data.total_branches);
        html += sysInfoItem('fa-solid fa-clipboard', 'الطلبات', data.total_orders);
        html += sysInfoItem('fa-solid fa-users', 'الزبائن', data.total_customers);
        html += sysInfoItem('fa-solid fa-star', 'التقييمات', data.total_reviews);
        html += '</div>';
        container.innerHTML = html;
    } catch (e) { console.error('System info error:', e); }
}

function sysInfoItem(icon, label, value) {
    return '<div class="sysinfo-item"><i class="' + icon + '" style="color:var(--gold)"></i><span class="sysinfo-label">' + label + '</span><span class="sysinfo-value">' + value + '</span></div>';
}

// === ACTIVITY LOG ===
async function loadActivityLog() {
    try {
        var res = await fetch('/api/admin/activity-log?limit=50', { headers: authHeaders() });
        if (res.status === 401) { logout(); return; }
        var logs = await res.json();
        if (currentSection === 'activity') {
            var container = document.getElementById('activityLogTable');
            if (!container) return;
            if (!logs.length) { container.innerHTML = emptyState('لا توجد نشاطات'); return; }
            var html = '<table><thead><tr><th>النشاط</th><th>التفاصيل</th><th>المستخدم</th><th>التاريخ</th></tr></thead><tbody>';
            logs.forEach(function(l) {
                html += '<tr>';
                html += '<td><span class="status-badge status-confirmed">' + l.action + '</span></td>';
                html += '<td>' + (l.details || '-') + '</td>';
                html += '<td>' + l.admin_user + '</td>';
                html += '<td>' + new Date(l.created_at).toLocaleString('ar-EG') + '</td>';
                html += '</tr>';
            });
            html += '</tbody></table>';
            container.innerHTML = html;
        }
        var badge = document.getElementById('notifBadge');
        if (badge && logs.length > 0) {
            var recent = logs.filter(function(l) {
                var diff = Date.now() - new Date(l.created_at).getTime();
                return diff < 3600000;
            });
            if (recent.length > 0) {
                badge.textContent = recent.length;
                badge.style.display = 'flex';
            } else {
                badge.style.display = 'none';
            }
        }
        var container2 = document.getElementById('recentActivity');
        if (container2) {
            if (!logs.length) { container2.innerHTML = '<div class="empty-state" style="padding:10px">لا توجد نشاطات</div>'; }
            else {
                var h2 = '<div class="activity-list">';
                logs.slice(0, 6).forEach(function(l) {
                    h2 += '<div class="activity-item">';
                    h2 += '<div class="activity-dot"></div>';
                    h2 += '<div class="activity-content">';
                    h2 += '<strong>' + l.action + '</strong>';
                    h2 += '<small>' + (l.details || '') + '</small>';
                    h2 += '</div>';
                    h2 += '<div class="activity-time">' + timeAgo(l.created_at) + '</div>';
                    h2 += '</div>';
                });
                h2 += '</div>';
                container2.innerHTML = h2;
            }
        }
    } catch (e) { console.error('Activity log error:', e); }
}

function timeAgo(dateStr) {
    var diff = Date.now() - new Date(dateStr).getTime();
    var mins = Math.floor(diff / 60000);
    if (mins < 1) return 'الآن';
    if (mins < 60) return 'منذ ' + mins + ' دقيقة';
    var hours = Math.floor(mins / 60);
    if (hours < 24) return 'منذ ' + hours + ' ساعة';
    var days = Math.floor(hours / 24);
    return 'منذ ' + days + ' يوم';
}

// === PRINT INVOICE ===
function printInvoice() {
    var orderId = document.getElementById('orderDetailId') ? document.getElementById('orderDetailId').textContent : '';
    var customer = document.getElementById('orderDetailCustomer') ? document.getElementById('orderDetailCustomer').textContent : '';
    var phone = document.getElementById('orderDetailPhone') ? document.getElementById('orderDetailPhone').textContent : '';
    var address = document.getElementById('orderDetailAddress') ? document.getElementById('orderDetailAddress').textContent : '';
    var payment = document.getElementById('orderDetailPayment') ? document.getElementById('orderDetailPayment').textContent : '';
    var notes = document.getElementById('orderDetailNotes') ? document.getElementById('orderDetailNotes').textContent : '';
    var total = document.getElementById('orderDetailTotal') ? document.getElementById('orderDetailTotal').textContent : '';
    var itemsTable = document.getElementById('orderDetailItems');
    var itemsHtml = itemsTable ? itemsTable.innerHTML : '';
    
    var win = window.open('', '_blank');
    win.document.write('<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><title>فاتورة ' + orderId + '</title>');
    win.document.write('<style>');
    win.document.write('body{font-family:Cairo,sans-serif;padding:30px;direction:rtl}');
    win.document.write('.header{text-align:center;border-bottom:3px solid #1B4332;padding-bottom:16px;margin-bottom:20px}');
    win.document.write('.header h1{color:#1B4332;font-size:28px;margin:0}');
    win.document.write('.header p{color:#666;margin:4px 0 0}');
    win.document.write('.info{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:16px 0;font-size:14px}');
    win.document.write('.info div{padding:6px 10px;background:#f5f5f5;border-radius:6px}');
    win.document.write('table{width:100%;border-collapse:collapse;margin:16px 0}');
    win.document.write('th{background:#1B4332;color:#fff;padding:10px;font-size:13px}');
    win.document.write('td{padding:10px;border-bottom:1px solid #eee;font-size:13px}');
    win.document.write('.total{background:#1B4332;color:#fff;padding:12px;text-align:center;font-size:18px;font-weight:800;border-radius:8px;margin-top:16px}');
    win.document.write('.footer{text-align:center;margin-top:24px;font-size:12px;color:#999}');
    win.document.write('.notes{background:#fff9e6;border:1px solid #f5c842;border-radius:8px;padding:10px;margin:12px 0;font-size:13px}');
    win.document.write('</style></head><body>');
    win.document.write('<div class="header"><h1>🍬 Refai Foods</h1><p>الرفاعي للحلويات</p><p>رقم الفاتورة: ' + orderId + '</p></div>');
    win.document.write('<div class="info"><div><strong>العميل:</strong> ' + customer + '</div><div><strong>الهاتف:</strong> ' + phone + '</div><div><strong>العنوان:</strong> ' + address + '</div><div><strong>طريقة الدفع:</strong> ' + payment + '</div></div>');
    win.document.write('<table>' + itemsHtml + '</table>');
    win.document.write('<div class="total">الإجمالي: ' + total + '</div>');
    if (notes && notes !== '-') win.document.write('<div class="notes"><strong>ملاحظات:</strong> ' + notes + '</div>');
    win.document.write('<div class="footer">Refai Foods - الرفاعي للحلويات | هاتف: 16442 | wa.me/201206387112</div>');
    win.document.write('</body></html>');
    win.document.close();
    setTimeout(function() { win.print(); }, 500);
}

// === LOG ADMIN ACTIONS ===
async function logActivity(action, details) {
    try {
        await fetch('/api/admin/activity-log?action=' + encodeURIComponent(action) + '&details=' + encodeURIComponent(details || ''), {
            method: 'POST', headers: authHeaders()
        });
    } catch (e) {}
}

// === ENHANCED LOAD DASHBOARD ===
var _origLoadDashboard = loadDashboard;
loadDashboard = async function() {
    await _origLoadDashboard();
    loadSalesChart();
    loadLowStockAlerts();
    loadSystemInfo();
    loadActivityLog();
};
