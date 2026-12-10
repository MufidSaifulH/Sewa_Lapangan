(() => {
  const validateSettings = (settings) => {
    if (!settings ||
      typeof settings.qrisImage !== "string" ||
      typeof settings.bankName !== "string" ||
      typeof settings.accountNumber !== "string" ||
      typeof settings.accountName !== "string" ||
      (settings.qrisImage && !/^data:image\/(?:png|jpeg|webp);base64,/.test(settings.qrisImage))) {
      throw new Error("Pengaturan pembayaran dari server tidak valid.");
    }
    return settings;
  };

  const loadSettings = async () => {
    const { settings } = await window.DioFidAuth.request("payment-settings");
    return validateSettings(settings);
  };

  const saveSettings = async (settings, removeQris = false) => {
    validateSettings(settings);
    const result = await window.DioFidAuth.request("payment-settings", {
      method: "POST",
      body: { ...settings, removeQris }
    });
    return validateSettings(result.settings);
  };

  const getAvailableMethods = (settings) => {
    validateSettings(settings);
    const methods = [];
    if (settings.qrisImage) methods.push("qris");
    if (settings.bankName.trim() && settings.accountNumber.trim() && settings.accountName.trim()) {
      methods.push("transfer");
    }
    return methods;
  };

  window.DioFidPaymentStore = { loadSettings, saveSettings, getAvailableMethods };
})();
