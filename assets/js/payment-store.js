(() => {
  const SETTINGS_KEY = "diofid-arena-payment-settings";
  const DEFAULT_SETTINGS = {
    qrisImage: "",
    bankName: "",
    accountNumber: "",
    accountName: ""
  };

  const loadSettings = () => {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored === null) return { ...DEFAULT_SETTINGS };

    const settings = JSON.parse(stored);
    if (!settings ||
      typeof settings.qrisImage !== "string" ||
      typeof settings.bankName !== "string" ||
      typeof settings.accountNumber !== "string" ||
      typeof settings.accountName !== "string" ||
      (settings.qrisImage && !/^data:image\/(?:png|jpeg|webp);base64,/.test(settings.qrisImage))) {
      throw new Error("Pengaturan pembayaran tidak valid. Periksa penyimpanan browser Anda.");
    }
    return settings;
  };

  const saveSettings = (settings) => {
    if (!settings ||
      typeof settings.qrisImage !== "string" ||
      typeof settings.bankName !== "string" ||
      typeof settings.accountNumber !== "string" ||
      typeof settings.accountName !== "string" ||
      (settings.qrisImage && !/^data:image\/(?:png|jpeg|webp);base64,/.test(settings.qrisImage))) {
      throw new Error("Data pembayaran tidak valid.");
    }
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return settings;
  };

  const getAvailableMethods = () => {
    const settings = loadSettings();
    const methods = [];
    if (settings.qrisImage) methods.push("qris");
    if (settings.bankName.trim() && settings.accountNumber.trim() && settings.accountName.trim()) {
      methods.push("transfer");
    }
    return methods;
  };

  window.DioFidPaymentStore = { loadSettings, saveSettings, getAvailableMethods };
})();
