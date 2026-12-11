const { createApp } = Vue;

const NILAI_AWAL = {
  age: 35,
  sex: "male",
  bmi: 27.5,
  children: 0,
  smoker: "no",
  region: "southeast",
};

createApp({
  data() {
    return {
      form: { ...NILAI_AWAL },
      kurs: 16000,
      hasil: null,
      memuat: false,
      pesanError: "",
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

    estimasiRupiah() {
      if (!this.hasil) return "";
      const rupiah = this.hasil.estimasi_biaya_usd * Number(this.kurs || 0);
      return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      }).format(rupiah);
    },
  },

  methods: {
    formatAngka(nilai) {
      return new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(nilai);
    },

    validasi() {
      const f = this.form;
      if (!Number.isInteger(f.age) || f.age < 18 || f.age > 64) {
        return "Umur harus berupa bilangan bulat antara 18 dan 64.";
      }
      if (typeof f.bmi !== "number" || Number.isNaN(f.bmi) || f.bmi < 15 || f.bmi > 54) {
        return "BMI harus berada di antara 15 dan 54.";
      }
      if (!Number.isInteger(f.children) || f.children < 0 || f.children > 5) {
        return "Jumlah anak harus berupa bilangan bulat antara 0 dan 5.";
      }
      return "";
    },

    async hitung() {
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
      } catch (galat) {
        this.pesanError = "Tidak dapat terhubung ke server. Pastikan aplikasi berjalan.";
      } finally {
        this.memuat = false;
      }
    },

    reset() {
      this.form = { ...NILAI_AWAL };
      this.hasil = null;
      this.pesanError = "";
    },
  },
}).mount("#app");
