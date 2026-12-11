# Estimasi Biaya Asuransi Kesehatan dengan Machine Learning

Aplikasi web untuk mengestimasi biaya medis tahunan nasabah asuransi kesehatan berdasarkan profilnya
(umur, jenis kelamin, BMI, jumlah anak, status perokok, dan wilayah). Proyek ini adalah Tugas Besar
Machine Learning Bagian 3, yang melanjutkan Bagian 1 (perumusan ide dengan CRISP-DM) dan Bagian 2
(data preparation, modelling, dan evaluation).

## Ringkasan proyek (CRISP-DM)

| Aspek | Penjelasan |
|---|---|
| Kebutuhan bisnis (ilustrasi) | Perusahaan asuransi kesehatan membutuhkan estimasi biaya medis nasabah yang cepat dan konsisten untuk menentukan premi dan cadangan klaim |
| Jenis tugas | Regresi (target: `charges`, dalam USD) |
| Sumber data | Kaggle, [Medical Cost Personal Datasets](https://www.kaggle.com/datasets/mirichoi0218/insurance) (1.338 baris, 7 kolom) |
| Model terpilih | Linear Regression dengan fitur interaksi, hasil tuning GridSearchCV (5-fold) |
| Hasil evaluasi | R² validasi CV 0,842; R² data uji 0,918; MAE data uji sekitar USD 2.039; kondisi good fit |
| Implementasi | Model dilatih di Google Colab, disimpan dengan joblib, lalu dipakai oleh API FastAPI dan antarmuka web Vue 3 |

## Struktur proyek

```
proyek-estimasi-biaya-asuransi/
├── app/
│   ├── main.py                 API FastAPI (endpoint /predict, /health) dan penyaji halaman web
│   ├── model/
│   │   └── model_biaya_asuransi.joblib   model hasil Google Colab (letakkan di sini)
│   └── static/
│       ├── index.html          antarmuka pengguna (Vue 3)
│       ├── app.js              logika antarmuka
│       ├── style.css           tampilan
│       └── vendor/             Vue 3 (build global) agar aplikasi berjalan tanpa internet
├── requirements.txt
└── README.md
```

## Cara menjalankan

Prasyarat: Python 3.10 atau lebih baru.

1. Letakkan file model hasil Google Colab (Cell 12 pada notebook Bagian 2) di folder `app/model/`
   dengan nama `model_biaya_asuransi.joblib`.

2. Buat dan aktifkan virtual environment, lalu pasang dependensi.

   Windows:
   ```
   python -m venv venv
   venv\Scripts\activate
   pip install -r requirements.txt
   ```
   macOS atau Linux:
   ```
   python3 -m venv venv
   source venv/bin/activate
   pip install -r requirements.txt
   ```

3. Samakan versi scikit-learn dengan versi yang dipakai di Google Colab (dicetak oleh Cell 12), misalnya:
   ```
   pip install scikit-learn==VERSI_DARI_COLAB
   ```

4. Jalankan aplikasi:
   ```
   python -m uvicorn app.main:app --reload
   ```

5. Buka http://127.0.0.1:8000 di browser. Dokumentasi API otomatis tersedia di http://127.0.0.1:8000/docs.

## Contoh pemakaian API

```
curl -X POST http://127.0.0.1:8000/predict \
  -H "Content-Type: application/json" \
  -d '{"age": 35, "sex": "male", "bmi": 27.5, "children": 2, "smoker": "no", "region": "southeast"}'
```

Respons:

```
{"estimasi_biaya_usd": 6929.66, "nama_model": "LinearRegression"}
```

Rentang input yang diterima (sesuai data latih): umur 18 sampai 64, BMI 15 sampai 54, jumlah anak 0 sampai 5,
`sex` (`female`/`male`), `smoker` (`yes`/`no`), dan `region` (`northeast`/`northwest`/`southeast`/`southwest`).

## Nilai pembanding untuk memastikan model termuat dengan benar

| Umur | Jenis kelamin | BMI | Anak | Perokok | Wilayah | Estimasi (USD) |
|---|---|---|---|---|---|---|
| 35 | male | 27,5 | 0 | no | southeast | 6.066,31 |
| 35 | male | 27,5 | 2 | no | southeast | 6.929,66 |
| 45 | male | 32 | 0 | yes | southeast | 41.583,94 |

Selisih sangat kecil dapat terjadi bila versi library berbeda.

## Catatan dan keterbatasan

- Data latih berasal dari Amerika Serikat dan bersatuan dolar AS. Konversi rupiah pada antarmuka memakai kurs
  ilustrasi yang dapat diubah pengguna.
- Hasil hanya estimasi dari model machine learning dan bukan keputusan akhir. Faktor lain seperti riwayat
  penyakit tidak ada pada data.
- Model disimpan dalam format `.joblib` karena dibuat dengan scikit-learn (format `.pth` adalah format PyTorch).

## Sumber data dan perangkat

- Data: Kaggle, Medical Cost Personal Datasets (mirichoi0218/insurance).
- Backend: FastAPI, scikit-learn, pandas, joblib.
- Frontend: Vue 3 (lisensi MIT, lihat `app/static/vendor/LICENSE-vue.txt`).
