(() => {
  const MAX_PHOTO_SIZE = 1024 * 1024;
  const DEFAULT_LOCATION = "Jalan Ngawi, Kabupaten Jomokerto, Provinsi Rongawi";
  let handleEditField = () => {};
  let handleDeleteField = () => {};
  const loadFields = async () => (await window.DioFidAuth.request("fields")).fields;

  const formatPrice = (price) => `Rp ${new Intl.NumberFormat("id-ID").format(price)}`;

  const createElement = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };

  const createVisual = (field) => {
    const visual = createElement("div", "field-visual");
    if (field.photo) {
      const image = createElement("img", "field-photo");
      image.src = field.photo;
      image.alt = `Foto ${field.name}`;
      visual.append(image);
    } else {
      visual.setAttribute("aria-hidden", "true");
      visual.append(createElement("span", "field-visual-label", field.sport));
    }
    return visual;
  };

  const renderUserFields = (fields) => {
    const list = document.getElementById("user-field-list");
    if (!list) return;

    const emptyMessage = document.getElementById("fields-empty");
    list.replaceChildren();
    fields.forEach((field) => {
      const card = createElement("a", "field-card");
      card.href = `detail.html?id=${encodeURIComponent(field.id)}`;
      card.append(createVisual(field));

      const content = createElement("div", "field-card-content");
      content.append(createElement("h2", "", field.name));
      content.append(createElement("p", "field-card-details", `${field.sport} · ${field.type}`));
      content.append(createElement("p", "field-card-description", field.description));

      const footer = createElement("div", "field-card-footer");
      const price = createElement("div", "field-price", formatPrice(field.price));
      price.append(createElement("span", "", "per jam"));
      footer.append(price, createElement("span", "field-detail-link", "Lihat detail →"));
      content.append(footer);
      card.append(content);
      list.append(card);
    });

    emptyMessage.hidden = fields.length > 0;
  };

  const renderAdminFields = (fields) => {
    const total = document.querySelector("[data-field-count]");
    if (total) total.textContent = String(fields.length);

    const list = document.getElementById("admin-field-list");
    if (!list) return;

    list.replaceChildren();

    if (fields.length === 0) {
      list.append(createElement("p", "fields-empty", "Belum ada lapangan. Tambahkan lapangan menggunakan formulir di atas."));
      return;
    }

    fields.forEach((field) => {
      const card = createElement("article", "admin-field-card");
      card.append(createVisual(field));
      const details = createElement("div", "admin-field-content");
      const titleRow = createElement("div", "admin-field-title");
      titleRow.append(createElement("h3", "", field.name));
      details.append(titleRow);
      details.append(createElement("p", "", `${field.sport} · ${field.type}`));
      if (field.location) details.append(createElement("p", "", `Lokasi: ${field.location}`));
      details.append(createElement("p", "", `${formatPrice(field.price)} per jam`));
      details.append(createElement("p", "admin-field-description", field.description));

      const actions = createElement("div", "admin-field-actions");
      const editButton = createElement("button", "secondary-button", "Edit");
      editButton.type = "button";
      editButton.addEventListener("click", () => handleEditField(field));
      const deleteButton = createElement("button", "secondary-button delete-button", "Hapus");
      deleteButton.type = "button";
      deleteButton.addEventListener("click", () => handleDeleteField(field));
      actions.append(editButton, deleteButton);
      details.append(actions);
      card.append(details);
      list.append(card);
    });
  };

  const showFormMessage = (message, isError) => {
    const output = document.getElementById("field-form-message");
    if (!output) return;
    output.textContent = message;
    output.classList.toggle("is-error", Boolean(isError));
  };

  const render = (fields) => {
    renderAdminFields(fields);
    renderUserFields(fields);
  };

  const readPhoto = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", () => reject(new Error("Foto tidak dapat dibaca. Coba pilih file lain.")));
    reader.readAsDataURL(file);
  });

  const setupAdmin = (fields) => {
    const form = document.getElementById("field-form");
    if (!form) return fields;
    const cancelButton = document.querySelector("[data-field-cancel]");
    const submitButton = form.querySelector('[type="submit"]');
    const locationInput = form.elements.location;
    const mapPreview = document.getElementById("field-map-preview");
    const mapFrame = document.getElementById("field-map-frame");
    const mapLink = document.getElementById("field-map-link");

    const updateMapPreview = () => {
      const location = locationInput.value.trim();
      const query = encodeURIComponent(location || DEFAULT_LOCATION);
      mapPreview.hidden = false;
      mapFrame.src = `https://www.google.com/maps?q=${query}&output=embed`;
      mapLink.href = `https://www.google.com/maps/search/?api=1&query=${query}`;
    };

    const resetForm = () => {
      form.reset();
      form.elements.id.value = "";
      updateMapPreview();
      submitButton.textContent = "Simpan Lapangan";
      cancelButton.hidden = true;
      showFormMessage("", false);
    };

    handleEditField = (field) => {
      form.elements.id.value = field.id;
      form.elements.name.value = field.name;
      form.elements.sport.value = field.sport;
      form.elements.type.value = field.type;
      locationInput.value = field.location || "";
      form.elements.facilities.value = field.facilities;
      form.elements.price.value = String(field.price);
      form.elements.description.value = field.description;
      updateMapPreview();
      submitButton.textContent = "Simpan Perubahan";
      cancelButton.hidden = false;
      showFormMessage("Mode edit: foto lama tetap digunakan jika foto baru tidak dipilih.", false);
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    handleDeleteField = async (field) => {
      if (!window.confirm(`Hapus lapangan "${field.name}"?`)) return;
      try {
        const result = await window.DioFidAuth.request("fields", {
          method: "DELETE",
          body: { id: field.id }
        });
        fields = await loadFields();
        render(fields);
        resetForm();
        showFormMessage(result.archived
          ? "Lapangan dihapus dari daftar. Riwayat pemesanan/pemeliharaan tetap tersimpan."
          : "Lapangan berhasil dihapus.", false);
      } catch (error) {
        showFormMessage(error.message || "Lapangan tidak dapat dihapus.", true);
      }
    };

    cancelButton.addEventListener("click", resetForm);
    locationInput.addEventListener("input", updateMapPreview);
    updateMapPreview();

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const id = String(data.get("id") || "");
      const name = String(data.get("name") || "").trim();
      const sport = String(data.get("sport") || "");
      const type = String(data.get("type") || "").trim();
      const price = Number(data.get("price"));
      const existing = fields.find((field) => field.id === id);
      const photoFile = form.elements.photo.files[0];

      if (!Number.isFinite(price) || price <= 0) {
        showFormMessage("Harga harus lebih besar dari 0.", true);
        return;
      }
      if (fields.some((field) => field.id !== id && field.name.toLocaleLowerCase("id-ID") === name.toLocaleLowerCase("id-ID"))) {
        showFormMessage("Nama lapangan tersebut sudah digunakan.", true);
        return;
      }
      if (photoFile && !["image/jpeg", "image/png", "image/gif", "image/webp"].includes(photoFile.type)) {
        showFormMessage("Foto harus berformat JPEG, PNG, GIF, atau WebP.", true);
        return;
      }
      if (photoFile && photoFile.size > MAX_PHOTO_SIZE) {
        showFormMessage("Ukuran foto maksimal 1 MB.", true);
        return;
      }

      try {
        const photo = photoFile ? await readPhoto(photoFile) : (existing ? existing.photo : "");
        const field = {
          ...(existing ? { id: existing.id } : {}),
          name,
          sport,
          type,
          location: String(data.get("location") || "").trim(),
          facilities: String(data.get("facilities") || "").trim(),
          price,
          description: String(data.get("description") || "").trim(),
          photo
        };
        await window.DioFidAuth.request("fields", {
          method: "POST",
          body: field
        });
        fields = await loadFields();
        render(fields);
        resetForm();
        showFormMessage(existing ? "Perubahan lapangan berhasil disimpan." : "Lapangan berhasil ditambahkan.", false);
      } catch (error) {
        showFormMessage(error.message || "Lapangan tidak dapat disimpan.", true);
      }
    });

    return fields;
  };

  window.DioFidFields = { loadFields, defaultLocation: DEFAULT_LOCATION };

  document.addEventListener("DOMContentLoaded", () => {
    loadFields().then((loadedFields) => {
      let fields = loadedFields;
      const adminForm = document.getElementById("field-form");
      if (adminForm) {
        fields = setupAdmin(fields);
      }
      render(fields);
    }).catch((error) => {
      const output = document.getElementById("field-form-message") || document.getElementById("booking-message");
      if (output) output.textContent = error.message || "Data lapangan tidak dapat dimuat.";
    });
  });
})();
