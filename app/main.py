from pathlib import Path
from typing import Literal

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
MODEL_PATH = BASE_DIR / "model" / "model_biaya_asuransi.joblib"

app = FastAPI(
    title="Estimasi Biaya Asuransi Kesehatan",
    description="API untuk mengestimasi biaya medis nasabah asuransi kesehatan. "
                "Model dilatih di Google Colab dan disimpan dalam format joblib.",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def muat_model():
    if not MODEL_PATH.exists():
        return None
    return joblib.load(MODEL_PATH)


def nama_model(mdl):
    langkah = getattr(mdl, "steps", None)
    if langkah:
        return langkah[-1][1].__class__.__name__
    return mdl.__class__.__name__


def hitung_prediksi_tunggal(mdl, payload: dict) -> float:
    baris = pd.DataFrame([payload])
    nilai = float(mdl.predict(baris)[0])
    return round(max(nilai, 0.0), 2)


model = muat_model()


class DataNasabah(BaseModel):
    age: int = Field(..., ge=18, le=64, description="Umur (18 sampai 64 tahun)")
    sex: Literal["female", "male"] = Field(..., description="Jenis kelamin")
    bmi: float = Field(..., ge=15, le=54, description="Indeks massa tubuh (15 sampai 54)")
    children: int = Field(..., ge=0, le=5, description="Jumlah anak tanggungan (0 sampai 5)")
    smoker: Literal["yes", "no"] = Field(..., description="Status perokok")
    region: Literal["northeast", "northwest", "southeast", "southwest"] = Field(
        ..., description="Wilayah tempat tinggal"
    )

    model_config = {
        "json_schema_extra": {
            "examples": [
                {
                    "age": 35,
                    "sex": "male",
                    "bmi": 27.5,
                    "children": 2,
                    "smoker": "no",
                    "region": "southeast",
                }
            ]
        }
    }


class HasilPrediksi(BaseModel):
    estimasi_biaya_usd: float
    estimasi_tanpa_rokok_usd: float
    estimasi_bmi_normal_usd: float
    nama_model: str


@app.get("/health")
def cek_kesehatan():
    return {"status": "ok", "model_dimuat": model is not None}


@app.post("/predict", response_model=HasilPrediksi)
def prediksi(data: DataNasabah):
    if model is None:
        raise HTTPException(
            status_code=503,
            detail="Model belum ditemukan. Letakkan file model_biaya_asuransi.joblib di folder app/model/.",
        )

    payload = data.model_dump()
    try:
        hasil_utama = hitung_prediksi_tunggal(model, payload)

        # Simulasi jika bukan perokok
        payload_non_smoker = {**payload, "smoker": "no"}
        hasil_non_smoker = (
            hasil_utama
            if payload["smoker"] == "no"
            else hitung_prediksi_tunggal(model, payload_non_smoker)
        )

        # Simulasi jika BMI berada di titik ideal (22.0)
        payload_bmi_normal = {**payload, "bmi": 22.0}
        hasil_bmi_normal = hitung_prediksi_tunggal(model, payload_bmi_normal)

    except Exception as galat:
        raise HTTPException(status_code=500, detail=f"Prediksi gagal: {galat}")

    return HasilPrediksi(
        estimasi_biaya_usd=hasil_utama,
        estimasi_tanpa_rokok_usd=hasil_non_smoker,
        estimasi_bmi_normal_usd=hasil_bmi_normal,
        nama_model=nama_model(model),
    )


@app.get("/", include_in_schema=False)
def beranda():
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")