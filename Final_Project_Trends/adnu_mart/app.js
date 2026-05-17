/* =============================================
   ADNU MART — app.js  (PHP backend edition)
   All db.*() mock calls replaced with fetch()
   calls to the PHP API endpoints.
   ============================================= */

// ─────────────────────────────────────────────
// API LAYER  (replaces the mock db object)
// Each function mirrors the original db.*() name
// so the rest of the file changes as little as possible.
// ─────────────────────────────────────────────
const api = {
    base: 'api',  // relative path — works on any host

    async _fetch(path, options = {}) {
        const res = await fetch(`${this.base}/${path}`, {
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',  // send session cookie
            ...options,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'API error');
        return data;
    },

    // ── Auth ─────────────────────────────────
    login: (email) =>
        api._fetch('auth/login.php', { method: 'POST', body: JSON.stringify({ email }) }),

    setupProfile: (full_name, username) =>
        api._fetch('auth/setup.php', { method: 'POST', body: JSON.stringify({ full_name, username }) }),

    logout: () =>
        api._fetch('auth/logout.php', { method: 'POST' }),

    me: () =>
        api._fetch('auth/me.php'),

    // ── Listings ─────────────────────────────
    getAllListings: (search = '', category = 'all') =>
        api._fetch(`listings/index.php?search=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}`),

    getTopRated: () =>
        api._fetch('listings/index.php?top=1'),

    countListings: () =>
        api._fetch('listings/index.php?count=1'),

    getMyListings: () =>
        api._fetch('listings/index.php?mine=1'),

    getListing: (id) =>
        api._fetch(`listings/index.php?id=${id}`),

    createListing: (payload) =>
        api._fetch('listings/index.php', { method: 'POST', body: JSON.stringify(payload) }),

    updateListingContact: (id, phone, alt_email) =>
        api._fetch(`listings/index.php?id=${id}`, { method: 'PUT', body: JSON.stringify({ phone, alt_email }) }),

    deleteListing: (id) =>
        api._fetch(`listings/index.php?id=${id}`, { method: 'DELETE' }),

    // ── Reviews ──────────────────────────────
    getReviews: (listingId) =>
        api._fetch(`reviews/index.php?listing_id=${listingId}`),

    postReview: (listing_id, stars, comment) =>
        api._fetch('reviews/index.php', { method: 'POST', body: JSON.stringify({ listing_id, stars, comment }) }),

    // ── Account ──────────────────────────────
    updateAccount: (full_name, username) =>
        api._fetch('account/index.php', { method: 'PUT', body: JSON.stringify({ full_name, username }) }),

    deleteAccount: () =>
        api._fetch('account/index.php', { method: 'DELETE' }),
};


// ─────────────────────────────────────────────
// SESSION / CURRENT USER
// ─────────────────────────────────────────────
let currentUser = {
    id: null,
    email: null,
    full_name: null,
    username: null
};


// ─────────────────────────────────────────────
// UTILITY HELPERS  (unchanged from original)
// ─────────────────────────────────────────────
function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.style.borderLeftColor = isError ? 'var(--error)' : 'var(--success)';
    toast.classList.remove('hidden');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.add('hidden'), 3000);
}

function starsHtml(avgRating) {
    const filled = Math.round(avgRating);
    return '★'.repeat(filled) + '☆'.repeat(5 - filled);
}

function tagLabel(category) {
    const map = { food: '🍜 Food & Bev', services: '📚 Services', retail: '🛍️ Retail' };
    return map[category] || category.toUpperCase();
}

function navigateTo(targetId) {
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const activeLink = document.querySelector(`[data-target="${targetId}"]`);
    if (activeLink) activeLink.classList.add('active');

    document.querySelectorAll('.page-section').forEach(s => s.classList.add('hidden'));
    document.getElementById(targetId).classList.remove('hidden');

    if (targetId === 'homeSection')       { updateStats(); renderRecommended(); }
    if (targetId === 'searchSection')     renderSearch();
    if (targetId === 'reviewSection')     renderReviews();
    if (targetId === 'myListingsSection') renderMyListings();

    if (targetId === 'accountSettingsSection') {
        document.getElementById('editProfileName').value     = currentUser.full_name || '';
        document.getElementById('editProfileUsername').value = currentUser.username   || '';
    }
}
window.navigateTo = navigateTo;


// ─────────────────────────────────────────────
// RENDER: PRODUCT CARD
// ─────────────────────────────────────────────
function buildPhotoGalleryHtml(photos, productId, prefix) {
    if (!photos || photos.length === 0) return '';
    const thumbs = photos.map((src, i) =>
        `<img src="${src}" class="card-photo-thumb" alt="Photo ${i + 1}"
              onclick="window.openLightbox(${productId}, ${i}, '${prefix}')" tabindex="0">`
    ).join('');
    return `<div class="card-photo-strip" id="${prefix}-photos-${productId}">${thumbs}</div>`;
}

function buildProductCard(product, prefix = 'card') {
    const avg     = parseFloat(product.avg_rating) || 0;
    const avgFmt  = avg > 0 ? avg.toFixed(1) : null;
    const ratingHtml  = avgFmt ? `<span class="card-rating">⭐ ${avgFmt}</span>` : '';
    const phoneHtml   = product.contact_phone ? `<p><strong>📞 Phone:</strong> ${product.contact_phone}</p>` : '';
    const altEmailHtml = product.contact_email ? `<p><strong>📧 Alt Email:</strong> ${product.contact_email}</p>` : '';
    const photosHtml  = buildPhotoGalleryHtml(product.photos || [], product.id, prefix);

    const card = document.createElement('div');
    card.className = 'product-card';
    card.dataset.productId = product.id;

    card.innerHTML = `
        <div class="card-top">
            <h4 class="card-name">${product.name}</h4>
            ${ratingHtml}
        </div>
        <span class="card-tag">${tagLabel(product.category)}</span>
        <p class="card-seller">Listed by <strong>${product.seller_username}</strong></p>
        ${photosHtml}

        <button id="${prefix}-buy-${product.id}" class="btn-primary"
                onclick="window.revealDesc(${product.id}, '${prefix}')">
            <span>View Details</span><span class="btn-arrow">→</span>
        </button>

        <div id="${prefix}-desc-${product.id}" class="product-details hidden">
            <p style="margin-bottom:0.85rem;"><strong>About:</strong> ${product.description}</p>
            <button id="${prefix}-contact-${product.id}" class="btn-secondary"
                    onclick="window.revealContact(${product.id}, '${prefix}')">
                Contact Seller
            </button>
            <div id="${prefix}-seller-${product.id}" class="seller-box hidden">
                <p><strong>👤 Username:</strong> ${product.seller_username}</p>
                <p><strong>📬 Gbox:</strong> ${product.seller_email}</p>
                ${phoneHtml}
                ${altEmailHtml}
            </div>
        </div>
    `;
    return card;
}

window.revealDesc    = (id, prefix) => {
    document.getElementById(`${prefix}-buy-${id}`).classList.add('hidden');
    document.getElementById(`${prefix}-desc-${id}`).classList.remove('hidden');
};
window.revealContact = (id, prefix) => {
    document.getElementById(`${prefix}-contact-${id}`).classList.add('hidden');
    document.getElementById(`${prefix}-seller-${id}`).classList.remove('hidden');
};


// ─────────────────────────────────────────────
// RENDER: HOME — stats + recommended
// ─────────────────────────────────────────────
async function updateStats() {
    try {
        const data = await api.countListings();
        document.getElementById('statListings').textContent = data.total;
    } catch { /* silent fail */ }
}

async function renderRecommended() {
    const container = document.getElementById('recommendedFeed');
    if (!container) return;
    container.innerHTML = '<p style="color:var(--text-faint);">Loading…</p>';
    try {
        const data = await api.getTopRated();
        container.innerHTML = '';
        if (!data.listings.length) {
            container.innerHTML = '<p style="color:var(--text-faint);">No rated listings yet.</p>';
            return;
        }
        data.listings.forEach(p => container.appendChild(buildProductCard(p, 'rec')));
    } catch (e) {
        container.innerHTML = '<p style="color:var(--error);">Could not load listings.</p>';
    }
}


// ─────────────────────────────────────────────
// RENDER: SEARCH / BROWSE
// ─────────────────────────────────────────────
async function renderSearch() {
    const container = document.getElementById('searchFeed');
    if (!container) return;
    const search   = document.getElementById('searchInput')?.value   || '';
    const category = document.getElementById('categoryFilter')?.value || 'all';

    container.innerHTML = '<p style="color:var(--text-faint);">Loading…</p>';
    try {
        const data = await api.getAllListings(search, category);
        container.innerHTML = '';
        if (!data.listings.length) {
            container.innerHTML = '<p style="color:var(--text-faint);">No listings found.</p>';
            return;
        }
        data.listings.forEach(p => container.appendChild(buildProductCard(p, 'srch')));
    } catch {
        container.innerHTML = '<p style="color:var(--error);">Could not load listings.</p>';
    }
}


// ─────────────────────────────────────────────
// RENDER: MY LISTINGS
// ─────────────────────────────────────────────
async function renderMyListings() {
    const feed    = document.getElementById('myListingsFeed');
    const emptyEl = document.getElementById('myListingsEmpty');
    feed.innerHTML = '<p style="color:var(--text-faint);">Loading…</p>';

    let listings = [];
    try {
        const data = await api.getMyListings();
        listings = data.listings;
    } catch {
        feed.innerHTML = '<p style="color:var(--error);">Could not load your listings.</p>';
        return;
    }

    feed.innerHTML = '';
    if (!listings.length) {
        emptyEl.classList.remove('hidden');
        return;
    }
    emptyEl.classList.add('hidden');

    listings.forEach(product => {
        const reviewCount = (product.reviews || []).length;
        const avg = reviewCount
            ? (product.reviews.reduce((s, r) => s + r.stars, 0) / reviewCount).toFixed(1)
            : null;
        const avgLabel = reviewCount
            ? `⭐ ${avg} (${reviewCount} review${reviewCount !== 1 ? 's' : ''})`
            : 'No reviews yet';

        const phoneVal    = product.contact_phone || '';
        const altEmailVal = product.contact_email || '';

        const reviewsHtml = reviewCount
            ? product.reviews.map(r => `
                <div class="review-item">
                    <div class="review-item-header">
                        <span class="review-rater">${r.rater_username}</span>
                        <span class="review-stars">${starsHtml(r.stars)} ${r.stars}/5</span>
                    </div>
                    <p class="review-comment">"${r.comment}"</p>
                </div>`).join('')
            : '<p style="font-size:0.82rem;color:var(--text-faint);padding:0.5rem 0;">No reviews yet.</p>';

        const card = document.createElement('div');
        card.className = 'my-listing-card';
        card.id = `my-card-${product.id}`;

        card.innerHTML = `
            <div class="card-top"><h4 class="card-name">${product.name}</h4></div>
            <span class="card-tag">${tagLabel(product.category)}</span>
            <p class="card-seller" style="font-size:0.82rem;color:var(--text-faint);">${avgLabel}</p>
            <p style="font-size:0.85rem;color:var(--text-muted);">${product.description}</p>

            <div class="seller-box" style="margin-top:0;">
                <p><strong>📬 Gbox:</strong> ${product.seller_email}</p>
                ${phoneVal    ? `<p><strong>📞 Phone:</strong> ${phoneVal}</p>`    : ''}
                ${altEmailVal ? `<p><strong>📧 Alt Email:</strong> ${altEmailVal}</p>` : ''}
            </div>

            <div id="editPanel-${product.id}" class="edit-contact-panel hidden">
                <p class="form-label">✏️ Edit Contact Info</p>
                <div class="edit-contact-row">
                    <div class="form-group">
                        <label class="form-label">Phone</label>
                        <input type="tel" id="editPhone-${product.id}" class="form-input"
                               value="${phoneVal}" placeholder="09XX XXX XXXX">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Alt Email</label>
                        <input type="email" id="editAltEmail-${product.id}" class="form-input"
                               value="${altEmailVal}" placeholder="yourname@email.com">
                    </div>
                </div>
                <button class="btn-save-contact"
                        onclick="window.saveContactEdit(${product.id})">✔ Save Changes</button>
            </div>

            <button class="btn-outline"
                    onclick="window.toggleEditPanel('myReviewPanel-${product.id}')"
                    style="margin:0.5rem 0;">💬 See Reviews</button>
            <div id="myReviewPanel-${product.id}" class="review-panel hidden">
                <div class="review-list">${reviewsHtml}</div>
            </div>

            <div class="my-listing-actions">
                <button class="btn-edit"
                        onclick="window.toggleEditPanel(${product.id})">✏️ Edit Contact</button>
                <button class="btn-delete"
                        onclick="window.deleteListing(${product.id})">🗑️ Delete</button>
            </div>
        `;
        feed.appendChild(card);
    });
}

window.toggleEditPanel = (id) => {
    const panel = document.getElementById(
        String(id).includes('myReviewPanel') ? id : `editPanel-${id}`
    );
    panel?.classList.toggle('hidden');
};

window.saveContactEdit = async (productId) => {
    const phone    = document.getElementById(`editPhone-${productId}`).value.trim();
    const altEmail = document.getElementById(`editAltEmail-${productId}`).value.trim();
    try {
        await api.updateListingContact(productId, phone, altEmail);
        showToast('Contact info updated! ✅');
        renderMyListings();
    } catch (e) {
        showToast(e.message || 'Update failed.', true);
    }
};

window.deleteListing = async (productId) => {
    if (!confirm('Delete this listing? This cannot be undone.')) return;
    try {
        await api.deleteListing(productId);
        showToast('Listing deleted.');
        renderMyListings();
    } catch (e) {
        showToast(e.message || 'Delete failed.', true);
    }
};


// ─────────────────────────────────────────────
// RENDER: REVIEWS (community tab)
// ─────────────────────────────────────────────
async function renderReviews() {
    const container = document.getElementById('reviewFeed');
    if (!container) return;
    container.innerHTML = '<p style="color:var(--text-faint);">Loading…</p>';

    let listings = [];
    try {
        const data = await api.getAllListings();
        listings = data.listings;
    } catch {
        container.innerHTML = '<p style="color:var(--error);">Could not load reviews.</p>';
        return;
    }

    container.innerHTML = '';

    for (const product of listings) {
        let productReviews = [];
        try {
            const rv = await api.getReviews(product.id);
            productReviews = rv.reviews;
        } catch { /* skip */ }

        const avg = productReviews.length
            ? productReviews.reduce((s, r) => s + r.stars, 0) / productReviews.length
            : 0;
        const avgLabel = productReviews.length
            ? `⭐ ${avg.toFixed(1)} (${productReviews.length} review${productReviews.length !== 1 ? 's' : ''})`
            : 'No reviews yet';

        const reviewsHtml = productReviews.length
            ? productReviews.map(r => `
                <div class="review-item">
                    <div class="review-item-header">
                        <span class="review-rater">${r.rater_username}</span>
                        <span class="review-stars">${starsHtml(r.stars)} ${r.stars}/5</span>
                    </div>
                    <p class="review-comment">"${r.comment}"</p>
                </div>`).join('')
            : `<p style="font-size:0.82rem;color:var(--text-faint);padding:0.5rem 0;">Be the first to leave a review!</p>`;

        const isMine = product.seller_email === currentUser.email;
        const card = document.createElement('div');
        card.className = 'product-card';
        card.innerHTML = `
            <div class="card-top"><h4 class="card-name">${product.name}</h4></div>
            <p class="card-seller">By <strong>${product.seller_username}</strong></p>
            <p style="font-size:0.83rem;color:var(--text-muted);"><strong>Avg. Rating:</strong> ${avgLabel}</p>

            <button class="btn-outline"
                    onclick="window.toggleReviewPanel(${product.id})">💬 See Reviews &amp; Rate</button>

            <div id="reviewPanel-${product.id}" class="review-panel hidden">
                <div class="review-list" id="reviewList-${product.id}">${reviewsHtml}</div>

                ${isMine ? `
                    <div class="write-review-form">
                        <p style="font-size:0.82rem;color:var(--text-faint);font-style:italic;">
                            You cannot review your own listing.
                        </p>
                    </div>
                ` : `
                    <div class="write-review-form">
                        <p class="write-review-title">Leave a Review</p>
                        <select id="starSelect-${product.id}" class="form-select">
                            <option value="5">⭐⭐⭐⭐⭐ — Excellent</option>
                            <option value="4">⭐⭐⭐⭐ — Good</option>
                            <option value="3">⭐⭐⭐ — Average</option>
                            <option value="2">⭐⭐ — Poor</option>
                            <option value="1">⭐ — Terrible</option>
                        </select>
                        <textarea id="commentBox-${product.id}" class="form-input"
                                  placeholder="Write your feedback…"
                                  style="min-height:70px;padding-left:0.9rem;"></textarea>
                        <button class="btn-secondary"
                                onclick="window.submitReview(${product.id})">Post Review</button>
                    </div>
                `}
            </div>
        `;
        container.appendChild(card);
    }
}

window.toggleReviewPanel = (productId) =>
    document.getElementById(`reviewPanel-${productId}`)?.classList.toggle('hidden');

window.submitReview = async (productId) => {
    const stars   = parseInt(document.getElementById(`starSelect-${productId}`).value);
    const comment = document.getElementById(`commentBox-${productId}`).value.trim();

    if (!comment) { showToast('Please write a comment before posting.', true); return; }

    try {
        await api.postReview(productId, stars, comment);
        showToast('Review posted! 🎉');
        renderReviews();
        document.getElementById(`reviewPanel-${productId}`)?.classList.remove('hidden');
    } catch (e) {
        showToast(e.message || 'Could not post review.', true);
    }
};


// ─────────────────────────────────────────────
// DOM READY
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {

    // ── Theme toggle ──────────────────────────
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    const themeIcon      = document.getElementById('themeIcon');

    function applyTheme(theme) {
        if (theme === 'light') {
            document.body.setAttribute('data-theme', 'light');
            themeIcon.textContent = '🌙';
        } else {
            document.body.removeAttribute('data-theme');
            themeIcon.textContent = '☀️';
        }
        localStorage.setItem('adnumart-theme', theme);
    }

    applyTheme(localStorage.getItem('adnumart-theme') || 'dark');
    themeToggleBtn.addEventListener('click', () => {
        applyTheme(document.body.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
    });
    // ──────────────────────────────────────────

    const loginSection        = document.getElementById('loginSection');
    const profileSetupSection = document.getElementById('profileSetupSection');
    const userNav             = document.getElementById('userNav');
    const siteFooter          = document.getElementById('siteFooter');
    const emailInput          = document.getElementById('emailInput');
    const errorMsg            = document.getElementById('errorMsg');

    function enterApp(user) {
        currentUser = user;
        document.getElementById('currentUser').textContent  = user.username;
        document.getElementById('userAvatar').textContent   = user.full_name.charAt(0).toUpperCase();
        document.getElementById('welcomeText').textContent  = `Welcome back, ${user.full_name}! 👋`;
        document.getElementById('productGbox').value        = user.email;

        loginSection.classList.add('hidden');
        profileSetupSection.classList.add('hidden');
        userNav.classList.remove('hidden');
        siteFooter.classList.remove('hidden');
        navigateTo('homeSection');
    }

    // Restore session on page reload
    try {
        const { user } = await api.me();
        if (user) { enterApp(user); }
    } catch { /* not logged in */ }

    emailInput.addEventListener('input', () => errorMsg.classList.add('hidden'));

    // ── STEP 1: Email verification ────────────
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = emailInput.value.trim().toLowerCase();
        try {
            const data = await api.login(email);
            errorMsg.classList.add('hidden');
            if (data.status === 'existing') {
                enterApp(data.user);
            } else {
                // New user — show profile setup
                loginSection.classList.add('hidden');
                profileSetupSection.classList.remove('hidden');
            }
        } catch {
            errorMsg.classList.remove('hidden');
        }
    });

    // ── STEP 2: Profile setup ─────────────────
    document.getElementById('profileForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const full_name = document.getElementById('profileName').value.trim();
        let   username  = document.getElementById('profileUsername').value.trim();
        if (!full_name || !username) { showToast('Please fill in all fields.', true); return; }

        try {
            const data = await api.setupProfile(full_name, username);
            enterApp(data.user);
        } catch (err) {
            showToast(err.message || 'Setup failed.', true);
        }
    });

    // ── Logout ────────────────────────────────
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        await api.logout();
        currentUser = { id: null, email: null, full_name: null, username: null };
        emailInput.value = '';
        document.getElementById('profileName').value     = '';
        document.getElementById('profileUsername').value = '';
        userNav.classList.add('hidden');
        siteFooter.classList.add('hidden');
        document.querySelectorAll('.page-section').forEach(s => s.classList.add('hidden'));
        profileSetupSection.classList.add('hidden');
        loginSection.classList.remove('hidden');
    });

    // ── Account settings ──────────────────────
    document.getElementById('accountForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const full_name = document.getElementById('editProfileName').value.trim();
        const username  = document.getElementById('editProfileUsername').value.trim();
        if (!full_name || !username) { showToast('Please fill in all fields.', true); return; }

        if (!confirm('Save these changes?')) return;
        try {
            const data = await api.updateAccount(full_name, username);
            currentUser = data.user;
            document.getElementById('currentUser').textContent = data.user.username;
            document.getElementById('userAvatar').textContent  = data.user.full_name.charAt(0).toUpperCase();
            showToast('Account updated! ✅');
            navigateTo('homeSection');
        } catch (err) {
            showToast(err.message || 'Update failed.', true);
        }
    });

    document.getElementById('deleteAccountBtn').addEventListener('click', async () => {
        if (!confirm('Delete your account? This cannot be undone.')) return;
        try {
            await api.deleteAccount();
            showToast('Account deleted.');
            document.getElementById('logoutBtn').click();
        } catch (err) {
            showToast(err.message || 'Could not delete account.', true);
        }
    });

    // ── Navigation ────────────────────────────
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', e => {
            e.preventDefault();
            navigateTo(link.getAttribute('data-target'));
        });
    });

    // ── Search live filtering ─────────────────
    document.getElementById('searchInput').addEventListener('input', renderSearch);
    document.getElementById('categoryFilter').addEventListener('change', renderSearch);

    // ── Photo Upload ──────────────────────────
    let pendingPhotos = [];
    const photoInput      = document.getElementById('photoInput');
    const photoUploadBtn  = document.getElementById('photoUploadBtn');
    const photoUploadZone = document.getElementById('photoUploadZone');
    const photoPreviewGrid = document.getElementById('photoPreviewGrid');
    const photoCounter    = document.getElementById('photoCounter');

    function updatePhotoCounter() {
        const remaining = 5 - pendingPhotos.length;
        photoCounter.textContent = pendingPhotos.length === 0
            ? 'Up to 5 photos • JPG, PNG, WEBP'
            : `${pendingPhotos.length}/5 photos added${remaining > 0 ? ` · ${remaining} remaining` : ' · Limit reached'}`;
        photoUploadBtn.disabled    = pendingPhotos.length >= 5;
        photoUploadBtn.textContent = pendingPhotos.length >= 5 ? 'Limit Reached' : 'Browse Photos';
    }

    function renderPhotoPreviews() {
        photoPreviewGrid.innerHTML = '';
        pendingPhotos.forEach((src, i) => {
            const wrap = document.createElement('div');
            wrap.className = 'photo-preview-thumb';
            wrap.innerHTML = `
                <img src="${src}" alt="Preview ${i + 1}">
                <button type="button" class="photo-remove-btn" aria-label="Remove photo"
                        onclick="window.removePhoto(${i})">×</button>
            `;
            photoPreviewGrid.appendChild(wrap);
        });
        updatePhotoCounter();
    }

    window.removePhoto = (index) => {
        pendingPhotos.splice(index, 1);
        renderPhotoPreviews();
    };

    function readFilesAsBase64(files) {
        const toRead = Array.from(files).slice(0, 5 - pendingPhotos.length);
        if (!toRead.length) { showToast('Maximum 5 photos allowed.', true); return; }
        let loaded = 0;
        toRead.forEach(file => {
            if (!file.type.startsWith('image/')) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                if (pendingPhotos.length < 5) pendingPhotos.push(e.target.result);
                if (++loaded === toRead.length) renderPhotoPreviews();
            };
            reader.readAsDataURL(file);
        });
    }

    photoUploadBtn.addEventListener('click', () => photoInput.click());
    photoInput.addEventListener('change', (e) => { readFilesAsBase64(e.target.files); photoInput.value = ''; });
    photoUploadZone.addEventListener('dragover', (e) => { e.preventDefault(); photoUploadZone.classList.add('dragover'); });
    photoUploadZone.addEventListener('dragleave', () => photoUploadZone.classList.remove('dragover'));
    photoUploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        photoUploadZone.classList.remove('dragover');
        readFilesAsBase64(e.dataTransfer.files);
    });

    // ── Post listing ──────────────────────────
    document.getElementById('postBtn').addEventListener('click', async () => {
        const name     = document.getElementById('productName').value.trim();
        const desc     = document.getElementById('productDesc').value.trim();
        const category = document.getElementById('productCategory').value;
        const phone    = document.getElementById('productPhone').value.trim();
        const altEmail = document.getElementById('productEmail').value.trim();

        if (!name || !desc) { showToast('Name and description are required.', true); return; }

        try {
            await api.createListing({
                name, description: desc, category,
                phone, alt_email: altEmail,
                photos: [...pendingPhotos]
            });

            document.getElementById('productName').value  = '';
            document.getElementById('productDesc').value  = '';
            document.getElementById('productPhone').value = '';
            document.getElementById('productEmail').value = '';
            pendingPhotos = [];
            renderPhotoPreviews();

            showToast('Listing posted! 🚀');
            navigateTo('myListingsSection');
        } catch (err) {
            showToast(err.message || 'Could not post listing.', true);
        }
    });
});


// ─────────────────────────────────────────────
// LIGHTBOX  (unchanged)
// ─────────────────────────────────────────────
let _lbPhotos = [];
let _lbIndex  = 0;

window.openLightbox = async (productId, startIndex) => {
    try {
        const data = await api.getListing(productId);
        const photos = (data.listing.photos || []).map(p => p.photo_data || p);
        if (!photos.length) return;
        _lbPhotos = photos;
        _lbIndex  = startIndex;
        updateLightbox();
        document.getElementById('photoLightbox').classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    } catch { /* silent */ }
};

window.closeLightbox = () => {
    document.getElementById('photoLightbox').classList.add('hidden');
    document.body.style.overflow = '';
};

function updateLightbox() {
    document.getElementById('lightboxImg').src         = _lbPhotos[_lbIndex];
    document.getElementById('lightboxCounter').textContent = `${_lbIndex + 1} / ${_lbPhotos.length}`;
    document.getElementById('lightboxPrev').style.visibility = _lbIndex > 0 ? 'visible' : 'hidden';
    document.getElementById('lightboxNext').style.visibility = _lbIndex < _lbPhotos.length - 1 ? 'visible' : 'hidden';
}

document.getElementById('lightboxPrev').addEventListener('click', () => { if (_lbIndex > 0) { _lbIndex--; updateLightbox(); } });
document.getElementById('lightboxNext').addEventListener('click', () => { if (_lbIndex < _lbPhotos.length - 1) { _lbIndex++; updateLightbox(); } });
document.addEventListener('keydown', (e) => {
    if (document.getElementById('photoLightbox').classList.contains('hidden')) return;
    if (e.key === 'ArrowLeft'  && _lbIndex > 0)                        { _lbIndex--; updateLightbox(); }
    if (e.key === 'ArrowRight' && _lbIndex < _lbPhotos.length - 1)    { _lbIndex++; updateLightbox(); }
    if (e.key === 'Escape') window.closeLightbox();
});