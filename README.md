# EDA Time Series Harga Bitcoin Harian (2010-2024)

Tugas Akhir 12 (TA-12) - Praktikum Pemodelan dan Simulasi
Nama: Atsaal Najwan | NIM: 301240012

Jurnal eksplorasi data time series (EDA Journal) atas harga penutupan (`Close`) Bitcoin harian,
17 Juli 2010 sampai 22 Mei 2024 (5.059 hari).

**Dataset:** [Bitcoin Historical Prices and Activity 2010-2024 (Kaggle)](https://www.kaggle.com/datasets/priyamchoksi/bitcoin-historical-prices-and-activity-2010-2024)

## Struktur repositori

```
.
├── TA12_EDA_Time_Series_Bitcoin.ipynb   # notebook utama (Jurnal Part 1-4, sudah berisi output)
├── data/
│   └── bitcoin_2010-07-17_2024-05-23.csv
├── figures/                             # 8 gambar hasil notebook (PNG)
├── requirements.txt
└── README.md
```

## Isi notebook

| Bagian | Isi |
|---|---|
| Part 1: The First Encounter | Load data, datetime index, cek gap tanggal, cek NaN, imputasi Forward Fill |
| Part 2: Visual Inspection | Plot mentah (linear dan log), resampling mingguan/bulanan, volatilitas |
| Part 3: Decomposing the Pattern | `seasonal_decompose` (multiplicative dan additive-log), kekuatan trend dan musiman |
| Part 4: Statistical Health Check | Rolling mean/std, uji ADF dan KPSS, plot ACF |

## Ringkasan temuan

- Data lengkap: 5.059 hari tanpa gap dan tanpa NaN pada `Close`.
- Tren naik sangat kuat (kekuatan trend sekitar 0,99); gelombang besar sekitar 4 tahunan (puncak 2013, 2017, 2021).
- Musiman tahunan lemah (sekitar 0,05), musiman mingguan nyaris tidak ada (sekitar 0,001).
- Harga `Close` dan `log(Close)` tidak stasioner; selisih pertama dan log return stasioner dalam rata-rata, tetapi variansnya berubah (volatilitas menurun dari waktu ke waktu).

## Cara menjalankan

```bash
pip install -r requirements.txt
jupyter notebook TA12_EDA_Time_Series_Bitcoin.ipynb
```

Di Google Colab: unggah notebook dan file CSV ke folder yang sama (atau ke `/content`), lalu jalankan semua sel.
Library yang dipakai: pandas, numpy, matplotlib, statsmodels.

## Status pengumpulan TA-12

- [x] Notebook `.ipynb` (Jurnal Part 1-4)
- [ ] Laporan analisis TA-12 (`.docx`) - menyusul
- [ ] Video proses dan penjelasan (YouTube) - menyusul
