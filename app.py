import os
from flask import Flask, render_template, send_from_directory, jsonify, request, send_file
from statsmodels.tsa.seasonal import seasonal_decompose
import pandas as pd
import numpy as np

app = Flask(__name__)

# Base path setup
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, 'data', 'bitcoin_2010-07-17_2024-05-23.csv')
NOTEBOOK_FILE = os.path.join(BASE_DIR, 'TA12_EDA_Time_Series_Bitcoin.ipynb')
FIGURES_DIR = os.path.join(BASE_DIR, 'figures')

def get_processed_dataframe():
    """Load and process the Bitcoin CSV dataset."""
    df = pd.read_csv(DATA_FILE)
    
    # Ensure Date sorting
    if 'End' in df.columns:
        df['Date'] = pd.to_datetime(df['End'])
    elif 'Start' in df.columns:
        df['Date'] = pd.to_datetime(df['Start'])
        
    df = df.sort_values('Date').reset_index(drop=True)
    
    # Compute Log Return if not present
    df['Log_Close'] = np.log(df['Close'])
    df['Log_Return'] = df['Log_Close'].diff()
    
    return df

@app.route('/')
def index():
    """Render main dashboard view."""
    df = get_processed_dataframe()
    
    total_days = len(df)
    min_date = df['Date'].min().strftime('%d %b %Y')
    max_date = df['Date'].max().strftime('%d %b %Y')
    min_price = df['Close'].min()
    max_price = df['Close'].max()
    avg_log_return = df['Log_Return'].mean()
    std_log_return = df['Log_Return'].std()
    
    kpis = {
        'total_days': f"{total_days:,}",
        'date_range': f"{min_date} – {max_date}",
        'min_price': f"${min_price:,.2f}",
        'max_price': f"${max_price:,.2f}",
        'avg_log_return': f"{avg_log_return:+.4%}" if not np.isnan(avg_log_return) else "0.00%",
        'volatility': f"{std_log_return:.4f}"
    }
    
    # Reads requirements file
    reqs = []
    req_path = os.path.join(BASE_DIR, 'requirements.txt')
    if os.path.exists(req_path):
        with open(req_path, 'r', encoding='utf-8') as f:
            reqs = [line.strip() for line in f if line.strip() and not line.startswith('#')]

    return render_template('index.html', kpis=kpis, requirements=reqs)

@app.route('/figures/<path:filename>')
def serve_figure(filename):
    """Serve visualization images from figures/ directory."""
    return send_from_directory(FIGURES_DIR, filename)

@app.route('/api/data')
def api_data():
    """API endpoint for dataset pagination, search, and filtering."""
    df = get_processed_dataframe()
    
    # Query params
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 15))
    search = request.args.get('search', '').strip()
    start_date = request.args.get('start_date', '')
    end_date = request.args.get('end_date', '')
    
    # Date Filtering
    if start_date:
        try:
            s_dt = pd.to_datetime(start_date)
            df = df[df['Date'] >= s_dt]
        except Exception:
            pass
            
    if end_date:
        try:
            e_dt = pd.to_datetime(end_date)
            df = df[df['Date'] <= e_dt]
        except Exception:
            pass
            
    # Text Search in Date string or values
    if search:
        search_lower = search.lower()
        date_str_series = df['Date'].dt.strftime('%Y-%m-%d')
        df = df[
            date_str_series.str.contains(search_lower) | 
            df['Close'].astype(str).str.contains(search_lower) |
            df['Volume'].astype(str).str.contains(search_lower)
        ]
        
    total_records = len(df)
    total_pages = max(1, (total_records + per_page - 1) // per_page)
    
    # Sorting: default descending by date for display
    df_sorted = df.sort_values('Date', ascending=False)
    
    start_idx = (page - 1) * per_page
    end_idx = start_idx + per_page
    paginated_df = df_sorted.iloc[start_idx:end_idx].copy()
    
    # Format for JSON output
    records = []
    for _, row in paginated_df.iterrows():
        records.append({
            'date': row['Date'].strftime('%Y-%m-%d'),
            'open': f"{row['Open']:,.2f}" if 'Open' in row and not pd.isna(row['Open']) else "-",
            'high': f"{row['High']:,.2f}" if 'High' in row and not pd.isna(row['High']) else "-",
            'low': f"{row['Low']:,.2f}" if 'Low' in row and not pd.isna(row['Low']) else "-",
            'close': f"{row['Close']:,.2f}",
            'volume': f"{row['Volume']:,.0f}" if 'Volume' in row and not pd.isna(row['Volume']) else "-",
            'market_cap': f"{row['Market Cap']:,.0f}" if 'Market Cap' in row and not pd.isna(row['Market Cap']) else "-",
            'log_return': f"{row['Log_Return']:+.4f}" if not pd.isna(row['Log_Return']) else "-"
        })
        
    return jsonify({
        'total': total_records,
        'page': page,
        'per_page': per_page,
        'total_pages': total_pages,
        'data': records
    })

@app.route('/download/csv')
def download_csv():
    """Download the Bitcoin dataset CSV."""
    return send_file(DATA_FILE, as_attachment=True, download_name='bitcoin_2010-07-17_2024-05-23.csv')

@app.route('/download/notebook')
def download_notebook():
    """Download the Jupyter Notebook."""
    return send_file(NOTEBOOK_FILE, as_attachment=True, download_name='TA12_EDA_Time_Series_Bitcoin.ipynb')

def _series_to_json_list(series, decimals=6):
    """Convert a pandas Series to a JSON-safe list, preserving NaN as None."""
    result = []
    for val in series:
        if pd.isna(val) or np.isinf(val):
            result.append(None)
        else:
            result.append(round(float(val), decimals))
    return result

@app.route('/api/simulate', methods=['POST'])
def simulate():
    """Run interactive EDA simulation on filtered and resampled Bitcoin data."""
    data = request.get_json(silent=True) or {}
    df = get_processed_dataframe()

    start_date = data.get('start_date') or df['Date'].min().strftime('%Y-%m-%d')
    end_date = data.get('end_date') or df['Date'].max().strftime('%Y-%m-%d')

    try:
        s_dt = pd.to_datetime(start_date)
        e_dt = pd.to_datetime(end_date)
    except Exception:
        return jsonify({'error': 'Format tanggal tidak valid.'}), 400

    if s_dt > e_dt:
        return jsonify({'error': 'Tanggal mulai harus lebih awal atau sama dengan tanggal akhir.'}), 400

    df = df[(df['Date'] >= s_dt) & (df['Date'] <= e_dt)]
    if df.empty:
        return jsonify({'error': 'Tidak ada data pada rentang tanggal yang dipilih.'}), 400

    freq_map = {'D': 'D', 'W': 'W', 'M': 'ME', 'ME': 'ME'}
    raw_freq = data.get('resample_freq', 'D')
    if raw_freq not in freq_map:
        return jsonify({'error': f'Frekuensi resampling tidak valid: {raw_freq}'}), 400
    freq = freq_map[raw_freq]

    # Resample only numeric Close column to avoid object-column aggregation errors
    df = df.set_index('Date')[['Close']].resample(freq).mean().interpolate().dropna()

    if len(df) < 4:
        return jsonify({
            'error': f'Data setelah resampling ({len(df)} titik) terlalu sedikit untuk dekomposisi (minimal 4 titik). Perluas rentang tanggal atau ubah frekuensi.'
        }), 400

    scale = data.get('scale', 'linear')
    if scale not in ('linear', 'log'):
        return jsonify({'error': f'Skala tidak valid: {scale}'}), 400

    if scale == 'log':
        df = df[df['Close'] > 0].copy()
        if len(df) < 4:
            return jsonify({'error': 'Data positif tidak cukup untuk transformasi logaritmik.'}), 400
        df['Close'] = np.log(df['Close'])

    try:
        win = int(data.get('rolling_window', 30))
        if win < 1:
            raise ValueError()
    except (TypeError, ValueError):
        return jsonify({'error': 'Rolling window harus berupa bilangan bulat >= 1.'}), 400

    notes = []
    if win > len(df):
        win = len(df)
        notes.append(f'Rolling window disesuaikan menjadi {win} mengikuti jumlah data.')

    df['RollingMean'] = df['Close'].rolling(win).mean()
    df['RollingStd'] = df['Close'].rolling(win).std()

    decomp_model = data.get('decomp_model', 'multiplicative')
    if decomp_model not in ('multiplicative', 'additive'):
        return jsonify({'error': f'Model dekomposisi tidak valid: {decomp_model}'}), 400

    if decomp_model == 'multiplicative' and (df['Close'] <= 0).any():
        decomp_model = 'additive'
        notes.append('Model dekomposisi otomatis dialihkan ke Additive karena skala logaritmik menghasilkan nilai <= 0.')

    default_period = {'D': 30, 'W': 12, 'ME': 12}.get(freq, 30)
    try:
        period = int(data.get('decomp_period') or default_period)
        if period < 2:
            period = 2
    except (TypeError, ValueError):
        period = default_period

    if len(df) < 2 * period:
        period = max(2, len(df) // 2)
        notes.append(f'Periode dekomposisi disesuaikan menjadi {period} agar memenuhi minimal 2 siklus data ({len(df)} titik).')

    decomp = seasonal_decompose(df['Close'], model=decomp_model, period=period)

    mean_val = float(df['Close'].mean())
    std_val = float(df['Close'].std()) if len(df) > 1 else 0.0
    min_val = float(df['Close'].min())
    max_val = float(df['Close'].max())

    if scale == 'linear':
        kpi = {
            'mean': f"${mean_val:,.2f}",
            'vol': f"${std_val:,.2f}",
            'min': f"${min_val:,.2f}",
            'max': f"${max_val:,.2f}",
            'count': f"{len(df):,}"
        }
    else:
        kpi = {
            'mean': f"{mean_val:.4f}",
            'vol': f"{std_val:.4f}",
            'min': f"{min_val:.4f}",
            'max': f"{max_val:.4f}",
            'count': f"{len(df):,}"
        }

    return jsonify({
        'kpi': kpi,
        'meta': {
            'scale': scale,
            'decomp_model': decomp_model,
            'decomp_period': period,
            'rolling_window': win,
            'notes': notes
        },
        'chart': {
            'dates': df.index.strftime('%Y-%m-%d').tolist(),
            'close': _series_to_json_list(df['Close']),
            'mean': _series_to_json_list(df['RollingMean']),
            'std': _series_to_json_list(df['RollingStd'])
        },
        'decomp': {
            'trend': _series_to_json_list(decomp.trend),
            'seasonal': _series_to_json_list(decomp.seasonal),
            'resid': _series_to_json_list(decomp.resid)
        }
    })

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
