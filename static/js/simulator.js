let chartMain = null;
let chartDecomp = null;

function showSimAlert(message, type = 'error') {
    const alertEl = document.getElementById('sim-alert');
    if (!alertEl) return;

    const isError = type === 'error';
    const borderColor = isError ? '#cb272f' : '#163300';
    const bgColor = isError ? 'rgba(203, 39, 47, 0.08)' : '#e2f6d5';
    const textColor = isError ? '#cb272f' : '#163300';

    alertEl.innerHTML = `
        <div class="insight-box" style="border-left-color: ${borderColor}; background-color: ${bgColor}; border-radius: 10px;">
            <p style="color: ${textColor}; font-weight: 500; margin: 0;">${message}</p>
        </div>
    `;
    alertEl.style.display = 'block';
}

function clearSimAlert() {
    const alertEl = document.getElementById('sim-alert');
    if (alertEl) {
        alertEl.style.display = 'none';
        alertEl.innerHTML = '';
    }
}

function renderSimKpis(kpi, meta) {
    const container = document.getElementById('sim-kpis');
    if (!container) return;

    const unitSuffix = meta.scale === 'log' ? ' (Log)' : '';
    container.innerHTML = `
        <div class="kpi-card">
            <div class="kpi-icon orange">μ</div>
            <div class="kpi-info">
                <span class="kpi-label">Rata-rata${unitSuffix}</span>
                <span class="kpi-value">${kpi.mean}</span>
            </div>
        </div>
        <div class="kpi-card">
            <div class="kpi-icon cyan">σ</div>
            <div class="kpi-info">
                <span class="kpi-label">Volatilitas (Std Dev)</span>
                <span class="kpi-value">${kpi.vol}</span>
            </div>
        </div>
        <div class="kpi-card">
            <div class="kpi-icon blue">↓</div>
            <div class="kpi-info">
                <span class="kpi-label">Minimum${unitSuffix}</span>
                <span class="kpi-value">${kpi.min}</span>
            </div>
        </div>
        <div class="kpi-card">
            <div class="kpi-icon green">↑</div>
            <div class="kpi-info">
                <span class="kpi-label">Maksimum${unitSuffix}</span>
                <span class="kpi-value">${kpi.max}</span>
            </div>
        </div>
    `;
}

function buildChartOptions(yLeftTitle, yRightTitle) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: 'index',
            intersect: false
        },
        plugins: {
            legend: {
                labels: {
                    color: '#163300',
                    font: {
                        family: 'Inter, sans-serif',
                        weight: '600'
                    }
                }
            }
        },
        scales: {
            x: {
                ticks: {
                    color: '#6a6c6a',
                    maxTicksLimit: 10
                },
                grid: {
                    color: 'rgba(14, 15, 12, 0.06)'
                }
            },
            y: {
                type: 'linear',
                position: 'left',
                title: {
                    display: true,
                    text: yLeftTitle,
                    color: '#163300',
                    font: {
                        family: 'Inter, sans-serif',
                        weight: '600'
                    }
                },
                ticks: {
                    color: '#6a6c6a'
                },
                grid: {
                    color: 'rgba(14, 15, 12, 0.08)'
                }
            },
            y1: {
                type: 'linear',
                position: 'right',
                title: {
                    display: true,
                    text: yRightTitle,
                    color: '#163300',
                    font: {
                        family: 'Inter, sans-serif',
                        weight: '600'
                    }
                },
                ticks: {
                    color: '#6a6c6a'
                },
                grid: {
                    drawOnChartArea: false
                }
            }
        }
    };
}

document.getElementById('btn-run-sim').addEventListener('click', async () => {
    const btn = document.getElementById('btn-run-sim');
    const resultsEl = document.getElementById('sim-results');
    const freq = document.getElementById('sim-freq').value;
    const defaultPeriods = { D: 30, W: 12, M: 12 };

    const payload = {
        start_date: document.getElementById('sim-start').value,
        end_date: document.getElementById('sim-end').value,
        resample_freq: freq,
        scale: document.getElementById('sim-scale').value,
        rolling_window: document.getElementById('sim-window').value,
        decomp_model: document.getElementById('sim-decomp').value,
        decomp_period: defaultPeriods[freq] || 30
    };

    clearSimAlert();
    btn.disabled = true;
    btn.textContent = 'Memproses...';

    try {
        const res = await fetch('/api/simulate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok) {
            resultsEl.style.display = 'none';
            showSimAlert(data.error || 'Gagal menjalankan simulasi.', 'error');
            return;
        }

        if (data.meta && data.meta.notes && data.meta.notes.length > 0) {
            showSimAlert(data.meta.notes.join(' '), 'info');
        }

        resultsEl.style.display = 'block';
        renderSimKpis(data.kpi, data.meta);

        const priceLabel = data.meta.scale === 'log' ? 'Log(Close)' : 'Close Price (USD)';
        const decompTitleEl = document.getElementById('decomp-title');
        if (decompTitleEl && data.meta) {
            const modelName = data.meta.decomp_model.charAt(0).toUpperCase() + data.meta.decomp_model.slice(1);
            decompTitleEl.textContent = `Dekomposisi (${modelName}, Period: ${data.meta.decomp_period}) — ${data.kpi.count} Titik`;
        }

        // Render Grafik Main
        const ctxMain = document.getElementById('chart-main').getContext('2d');
        if (chartMain) chartMain.destroy();
        chartMain = new Chart(ctxMain, {
            type: 'line',
            data: {
                labels: data.chart.dates,
                datasets: [
                    {
                        label: priceLabel,
                        data: data.chart.close,
                        borderColor: '#163300',
                        backgroundColor: 'rgba(159, 232, 112, 0.22)',
                        borderWidth: 2,
                        pointRadius: 0,
                        tension: 0.1,
                        yAxisID: 'y'
                    },
                    {
                        label: `Rolling Mean (${data.meta.rolling_window})`,
                        data: data.chart.mean,
                        borderColor: '#0b4c72',
                        borderWidth: 2,
                        pointRadius: 0,
                        tension: 0.1,
                        yAxisID: 'y'
                    },
                    {
                        label: `Rolling Std (${data.meta.rolling_window})`,
                        data: data.chart.std,
                        borderColor: '#cb272f',
                        borderWidth: 1.5,
                        borderDash: [4, 4],
                        pointRadius: 0,
                        tension: 0.1,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: buildChartOptions(priceLabel, 'Rolling Std Dev')
        });

        // Render Grafik Dekomposisi
        const ctxDecomp = document.getElementById('chart-decomp').getContext('2d');
        if (chartDecomp) chartDecomp.destroy();
        chartDecomp = new Chart(ctxDecomp, {
            type: 'line',
            data: {
                labels: data.chart.dates,
                datasets: [
                    {
                        label: 'Trend',
                        data: data.decomp.trend,
                        borderColor: '#054d28',
                        borderWidth: 2,
                        pointRadius: 0,
                        tension: 0.1,
                        yAxisID: 'y'
                    },
                    {
                        label: 'Seasonal',
                        data: data.decomp.seasonal,
                        borderColor: '#0b4c72',
                        borderWidth: 1.5,
                        pointRadius: 0,
                        tension: 0.1,
                        yAxisID: 'y1'
                    },
                    {
                        label: 'Residual',
                        data: data.decomp.resid,
                        borderColor: '#cb272f',
                        borderWidth: 1,
                        pointRadius: 0,
                        tension: 0.1,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: buildChartOptions('Trend', 'Seasonal & Residual')
        });
    } catch (err) {
        console.error('Error:', err);
        resultsEl.style.display = 'none';
        showSimAlert('Terjadi kesalahan jaringan atau server saat menjalankan simulasi.', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Jalankan Simulasi';
    }
});
