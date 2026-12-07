(() => {
  const form = document.getElementById("payment-settings-form");
  if (!form) return;

  const message = document.getElementById("payment-settings-message");
  const imageInput = document.getElementById("qris-image");
  const previewContainer = document.getElementById("qris-preview-container");
  const preview = document.getElementById("qris-preview");
  const removeContainer = document.getElementById("remove-qris-container");
  const removeCheckbox = document.getElementById("remove-qris");
  const saveButton = document.getElementById("save-payment-settings");
  const maxImageSize = 2 * 1024 * 1024;
  let hasSavedQris = false;
  let savedQrisImage = "";

  const showMessage = (text, isError = false) => {
    message.textContent = text;
    message.classList.toggle("is-error", isError);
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

  const loadSettings = async () => {
    const { settings } = await window.DioFidAuth.request("payment-settings");
    document.getElementById("bank-name").value = settings.bankName;
    document.getElementById("account-number").value = settings.accountNumber;
    document.getElementById("account-holder").value = settings.accountHolder;
    hasSavedQris = Boolean(settings.qrisImage);
    savedQrisImage = settings.qrisImage;
    previewContainer.hidden = !hasSavedQris;
    removeContainer.hidden = !hasSavedQris;
    if (hasSavedQris) preview.src = savedQrisImage;
  };

  imageInput.addEventListener("change", () => {
    const file = imageInput.files[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      imageInput.value = "";
      showMessage("Gambar QRIS harus berformat JPEG, PNG, atau WebP.", true);
      return;
    }
    if (file.size > maxImageSize) {
      imageInput.value = "";
      showMessage("Ukuran gambar QRIS maksimal 2 MB.", true);
      return;
    }
    readImage(file).then((image) => {
      preview.src = image;
      previewContainer.hidden = false;
      removeCheckbox.checked = false;
      showMessage("");
    }).catch((error) => showMessage(error.message, true));
  });

  removeCheckbox.addEventListener("change", () => {
    if (removeCheckbox.checked) {
      imageInput.value = "";
      previewContainer.hidden = true;
    } else if (savedQrisImage) {
      preview.src = savedQrisImage;
      previewContainer.hidden = false;
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const bankName = document.getElementById("bank-name").value.trim();
    const accountNumber = document.getElementById("account-number").value.trim();
    const accountHolder = document.getElementById("account-holder").value.trim();
    const hasBankDetails = bankName !== "" || accountNumber !== "" || accountHolder !== "";
    if (hasBankDetails && (!bankName || !accountNumber || !accountHolder)) {
      showMessage("Isi nama bank, nomor rekening, dan nama pemilik secara lengkap.", true);
      return;
    }

    saveButton.disabled = true;
    try {
      const file = imageInput.files[0];
      const qrisImage = file ? await readImage(file) : "";
      await window.DioFidAuth.request("payment-settings", {
        method: "POST",
        body: {
          qrisImage,
          removeQris: removeCheckbox.checked,
          bankName,
          accountNumber,
          accountHolder
        }
      });
      form.reset();
      await loadSettings();
      showMessage("Pengaturan pembayaran berhasil disimpan.");
    } catch (error) {
      showMessage(error.message || "Pengaturan pembayaran tidak dapat disimpan.", true);
    } finally {
      saveButton.disabled = false;
    }
  });

  loadSettings().catch((error) => showMessage(error.message || "Pengaturan pembayaran tidak dapat dimuat.", true));
})();
