(() => {
  const MAX_QRIS_SIZE = 1024 * 1024;
  const form = document.querySelector("#payment-settings-form");
  const message = document.querySelector("#payment-settings-message");
  const preview = document.querySelector("#qris-preview");

  const showMessage = (text, isError = false) => {
    message.textContent = text;
    message.classList.toggle("is-error", isError);
  };

  const showPreview = (image) => {
    preview.hidden = !image;
    if (image) preview.src = image;
    else preview.removeAttribute("src");
  };

  const readImage = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Gambar QRIS tidak dapat dibaca."));
        return;
      }
      resolve(reader.result);
    });
    reader.addEventListener("error", () => reject(new Error("Gambar QRIS tidak dapat dibaca.")));
    reader.readAsDataURL(file);
  });

  const populateSettings = (settings) => {
    form.elements.bankName.value = settings.bankName;
    form.elements.accountNumber.value = settings.accountNumber;
    form.elements.accountHolder.value = settings.accountName;
    showPreview(settings.qrisImage);
  };

  window.DioFidPaymentStore.loadSettings().then(populateSettings).catch((error) => {
    showMessage(error.message || "Pengaturan pembayaran tidak dapat dimuat.", true);
    form.querySelector('[type="submit"]').disabled = true;
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;
    showMessage("");

    try {
      const current = await window.DioFidPaymentStore.loadSettings();
      const imageFile = form.elements.qrisImage.files[0];
      if (imageFile && !["image/png", "image/jpeg", "image/webp"].includes(imageFile.type)) {
        throw new Error("Gambar QRIS harus berupa PNG, JPG, atau WebP.");
      }
      if (imageFile && imageFile.size > MAX_QRIS_SIZE) {
        throw new Error("Ukuran gambar QRIS maksimal 1 MB.");
      }

      const qrisImage = imageFile
        ? await readImage(imageFile)
        : form.elements.removeQris.checked
          ? ""
          : current.qrisImage;
      const settings = await window.DioFidPaymentStore.saveSettings({
        qrisImage,
        bankName: form.elements.bankName.value.trim(),
        accountNumber: form.elements.accountNumber.value.trim(),
        accountName: form.elements.accountHolder.value.trim()
      }, form.elements.removeQris.checked);
      showPreview(settings.qrisImage);
      form.reset();
      form.elements.bankName.value = settings.bankName;
      form.elements.accountNumber.value = settings.accountNumber;
      form.elements.accountHolder.value = settings.accountName;
      showMessage("Pengaturan pembayaran berhasil disimpan.");
    } catch (error) {
      showMessage(error.message || "Pengaturan pembayaran tidak dapat disimpan.", true);
    } finally {
      submitButton.disabled = false;
    }
  });
})();
