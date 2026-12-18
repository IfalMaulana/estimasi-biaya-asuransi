const { createApp } = Vue;

const NILAI_AWAL = {
  age: 35,
  sex: "male",
  bmi: 27.5,
  children: 0,
  smoker: "no",
  region: "southeast",
};

const STORAGE_KEY = "riwayat_estimasi_asuransi_v1";

createApp({
  data() {
    return {
      form: { ...NILAI_AWAL },
      pakaiKalkulatorBmi: false,
      tinggiCm: 170,
      beratKg: 79.5,
      kurs: 16000,
      hasil: null,
      memuat: false,
      pesanError: "",
      riwayat: this.muatRiwayat(),
    };
  },

  computed: {
    kategoriBmi() {
      const bmi = Number(this.form.bmi);
      if (!bmi) return "-";
      if (bmi < 18.5) return "Berat badan kurang";
      if (bmi < 25) return "Normal";
      if (bmi < 30) return "Kelebihan berat badan";
      return "Obesitas";
    },

    estimasiRupiahTahunan() {
      if (!this.hasil) return 0;
      return this.hasil.estimasi_biaya_usd * Number(this.kurs || 0);
    },

    estimasiRupiahBulanan() {
      return this.estimasiRupiahTahunan / 12;
    },

    hematBerhentiMerokok() {
      if (!this.hasil) return 0;
      return Math.max(0, this.hasil.estimasi_biaya_usd - this.hasil.estimasi_tanpa_rokok_usd);
    },

    hematBmiNormal() {
      if (!this.hasil) return 0;
      return Math.max(0, this.hasil.estimasi_biaya_usd - this.hasil.estimasi_bmi_normal_usd);
    },

    adaSimulasiPenghematan() {
      if (!this.hasil) return false;
      return (
        (this.form.smoker === "yes" && this.hematBerhentiMerokok > 0) ||
        (this.form.bmi > 24.9 && this.hematBmiNormal > 0)
      );
    },
  },

  methods: {
    formatAngka(nilai) {
      return new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(nilai);
    },

    formatRupiah(nilai) {
      return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      }).format(nilai);
    },

    updateBmiOtomatis() {
      if (!this.pakaiKalkulatorBmi) return;
      const tinggiMeter = Number(this.tinggiCm) / 100;
      const berat = Number(this.beratKg);
      if (tinggiMeter > 0 && berat > 0) {
        const bmiHitung = berat / (tinggiMeter * tinggiMeter);
        this.form.bmi = Number(bmiHitung.toFixed(1));
      }
    },

    isiContoh(tipe) {
      this.pakaiKalkulatorBmi = false;
      if (tipe === "sehat") {
        this.form = {
          age: 28,
          sex: "female",
          bmi: 22.0,
          children: 0,
          smoker: "no",
          region: "northwest",
        };
      } else {
        this.form = {
          age: 52,
          sex: "male",
          bmi: 34.2,
          children: 2,
          smoker: "yes",
          region: "southeast",
        };
      }
      this.pesanError = "";
    },

    validasi() {
      const f = this.form;
      if (!Number.isInteger(f.age) || f.age < 18 || f.age > 64) {
        return "Umur harus berupa bilangan bulat antara 18 dan 64.";
      }
      if (typeof f.bmi !== "number" || Number.isNaN(f.bmi) || f.bmi < 15 || f.bmi > 54) {
        return "BMI harus berada di antara 15 dan 54 (sesuaikan tinggi/berat badan).";
      }
      if (!Number.isInteger(f.children) || f.children < 0 || f.children > 5) {
        return "Jumlah anak harus berupa bilangan bulat antara 0 dan 5.";
      }
      return "";
    },

    muatRiwayat() {
      try {
        const tersimpan = localStorage.getItem(STORAGE_KEY);
        return tersimpan ? JSON.parse(tersimpan) : [];
      } catch {
        return [];
      }
    },

    simpanKeRiwayat(usd) {
      const waktu = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      });
      this.riwayat.unshift({
        id: Date.now(),
        waktu,
        ...this.form,
        usd,
      });
      if (this.riwayat.length > 8) {
        this.riwayat = this.riwayat.slice(0, 8);
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.riwayat));
      } catch {
        // Abaikan jika storage penuh
      }
    },

    hapusRiwayat() {
      this.riwayat = [];
      localStorage.removeItem(STORAGE_KEY);
    },

    async hitung() {
      if (this.pakaiKalkulatorBmi) {
        this.updateBmiOtomatis();
      }
      this.pesanError = this.validasi();
      if (this.pesanError) {
        this.hasil = null;
        return;
      }

      this.memuat = true;
      this.hasil = null;

      try {
        const respons = await fetch("/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(this.form),
        });
        const data = await respons.json();

        if (!respons.ok) {
          if (Array.isArray(data.detail)) {
            this.pesanError = data.detail
              .map((d) => `${d.loc[d.loc.length - 1]}: ${d.msg}`)
              .join("; ");
          } else {
            this.pesanError = data.detail || "Terjadi kesalahan pada server.";
          }
          return;
        }

        this.hasil = data;
        this.simpanKeRiwayat(data.estimasi_biaya_usd);
      } catch (galat) {
        this.pesanError = "Tidak dapat terhubung ke server. Pastikan aplikasi berjalan.";
      } finally {
        this.memuat = false;
      }
    },

    reset() {
      this.pakaiKalkulatorBmi = false;
      this.form = { ...NILAI_AWAL };
      this.hasil = null;
      this.pesanError = "";
    },
  },
}).mount("#app");