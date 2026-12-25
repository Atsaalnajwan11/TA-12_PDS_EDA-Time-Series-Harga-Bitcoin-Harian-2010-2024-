/* ==========================================================================
   Bitcoin Time Series EDA Dashboard - JavaScript
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initTableData();
  initLightbox();
});

/* --------------------------------------------------------------------------
 * Navigation & Tabs
 * -------------------------------------------------------------------------- */
function initNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  const tabContents = document.querySelectorAll('.tab-content');
  const pageTitle = document.getElementById('page-title');
  const mobileToggle = document.getElementById('mobile-toggle');
  const sidebar = document.getElementById('sidebar');

  const titles = {
    'tab-overview': 'Overview & Data Mentah',
    'tab-trends': 'Tren & Volatilitas',
    'tab-seasonality': 'Dekomposisi & Indeks Musiman',
    'tab-stationarity': 'Uji Stasioneritas & ACF',
    'tab-simulator': 'Simulasi EDA',
    'tab-data': 'Data Interactive & Dokumentasi'
  };

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const targetTab = item.getAttribute('data-tab');

      // Update active nav (syncs desktop segmented nav + mobile drawer)
      navItems.forEach(nav => {
        if (nav.getAttribute('data-tab') === targetTab) {
          nav.classList.add('active');
        } else {
          nav.classList.remove('active');
        }
      });

      // Update visible tab
      tabContents.forEach(tab => {
        if (tab.id === targetTab) {
          tab.classList.add('active');
        } else {
          tab.classList.remove('active');
        }
      });

      // Update title
      if (titles[targetTab] && pageTitle) {
        pageTitle.textContent = titles[targetTab];
      }

      // Close mobile sidebar if open
      if (sidebar && sidebar.classList.contains('open')) {
        sidebar.classList.remove('open');
      }

      // Scroll to top
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  // Mobile sidebar toggle
  if (mobileToggle && sidebar) {
    mobileToggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });
    sidebar.addEventListener('click', (e) => {
      if (e.target === sidebar) {
        sidebar.classList.remove('open');
      }
    });
  }
}

/* --------------------------------------------------------------------------
 * Interactive Data Table & Pagination
 * -------------------------------------------------------------------------- */
let currentPage = 1;
let currentPerPage = 15;

function initTableData() {
  const searchInput = document.getElementById('table-search');
  const startDateInput = document.getElementById('filter-start');
  const endDateInput = document.getElementById('filter-end');
  const perPageSelect = document.getElementById('per-page');
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const btnReset = document.getElementById('btn-reset');

  if (!searchInput) return;

  function fetchTableData(page = 1) {
    currentPage = page;
    const searchVal = searchInput.value.trim();
    const startDate = startDateInput ? startDateInput.value : '';
    const endDate = endDateInput ? endDateInput.value : '';
    currentPerPage = perPageSelect ? parseInt(perPageSelect.value, 10) : 15;

    const queryParams = new URLSearchParams({
      page: currentPage,
      per_page: currentPerPage,
      search: searchVal,
      start_date: startDate,
      end_date: endDate
    });

    const tbody = document.getElementById('table-body');
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 24px; color: var(--color-slate);">Memuat data...</td></tr>`;

    fetch(`/api/data?${queryParams.toString()}`)
      .then(res => res.json())
      .then(data => {
        renderTableRows(data.data);
        updatePaginationInfo(data);
      })
      .catch(err => {
        console.error("Error fetching table data:", err);
        tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--color-alarm-red); padding: 24px;">Gagal memuat data dataset.</td></tr>`;
      });
  }

  function renderTableRows(rows) {
    const tbody = document.getElementById('table-body');
    if (!rows || rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 24px; color: var(--color-slate);">Tidak ada data yang cocok dengan filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map(row => {
      const logRetVal = parseFloat(row.log_return);
      let retClass = '';
      if (!isNaN(logRetVal)) {
        retClass = logRetVal > 0 ? 'positive' : logRetVal < 0 ? 'negative' : '';
      }

      return `
        <tr>
          <td><strong>${row.date}</strong></td>
          <td>$${row.close}</td>
          <td>$${row.open}</td>
          <td>$${row.high}</td>
          <td>$${row.low}</td>
          <td>${row.volume}</td>
          <td>${row.market_cap}</td>
          <td class="${retClass}">${row.log_return}</td>
        </tr>
      `;
    }).join('');
  }

  function updatePaginationInfo(meta) {
    const pageInfo = document.getElementById('page-info');
    if (pageInfo) {
      pageInfo.textContent = `Halaman ${meta.page} dari ${meta.total_pages} (${meta.total.toLocaleString()} baris)`;
    }
    if (btnPrev) btnPrev.disabled = meta.page <= 1;
    if (btnNext) btnNext.disabled = meta.page >= meta.total_pages;
  }

  // Event Listeners
  let debounceTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => fetchTableData(1), 300);
  });

  if (startDateInput) startDateInput.addEventListener('change', () => fetchTableData(1));
  if (endDateInput) endDateInput.addEventListener('change', () => fetchTableData(1));
  if (perPageSelect) perPageSelect.addEventListener('change', () => fetchTableData(1));

  if (btnPrev) {
    btnPrev.addEventListener('click', () => {
      if (currentPage > 1) fetchTableData(currentPage - 1);
    });
  }

  if (btnNext) {
    btnNext.addEventListener('click', () => {
      fetchTableData(currentPage + 1);
    });
  }

  if (btnReset) {
    btnReset.addEventListener('click', () => {
      searchInput.value = '';
      if (startDateInput) startDateInput.value = '';
      if (endDateInput) endDateInput.value = '';
      if (perPageSelect) perPageSelect.value = '15';
      fetchTableData(1);
    });
  }

  // Initial load
  fetchTableData(1);
}

/* --------------------------------------------------------------------------
 * Image Lightbox Modal
 * -------------------------------------------------------------------------- */
function initLightbox() {
  const modal = document.getElementById('image-modal');
  const modalImg = document.getElementById('modal-img');
  const modalClose = document.getElementById('modal-close') || document.querySelector('.modal-close');
  const images = document.querySelectorAll('.img-container img');

  if (!modal || !modalImg) return;

  images.forEach(img => {
    img.addEventListener('click', () => {
      modalImg.src = img.src;
      modalImg.alt = img.alt || 'Visualization Preview';
      modal.classList.add('active');
    });
  });

  if (modalClose) {
    modalClose.addEventListener('click', () => {
      modal.classList.remove('active');
    });
  }

  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.remove('active');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('active')) {
      modal.classList.remove('active');
    }
  });
}
