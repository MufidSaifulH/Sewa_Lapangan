document.addEventListener("DOMContentLoaded", async () => {
  const fieldId = new URLSearchParams(window.location.search).get("id");
  const fieldContent = document.querySelector("#detail-content");
  const errorMessage = document.querySelector("#detail-error");

  try {
    const fields = await window.DioFidFields.loadFields();
    const field = fields.find((item) => item.id === fieldId && item.active);
    if (!field) {
      errorMessage.textContent = "Lapangan tidak ditemukan atau sedang tidak tersedia.";
      errorMessage.hidden = false;
      return;
    }

    fieldContent.hidden = false;
    document.title = `${field.name} | DioFid Arena`;
    document.querySelector("#detail-title").textContent = field.name;
    document.querySelector("#detail-sport-visual").textContent = field.sport;
    document.querySelector("#detail-type").textContent = `${field.sport} · ${field.type}`;
    document.querySelector("#detail-sport").textContent = field.sport;
    document.querySelector("#detail-description").textContent = field.description;
    document.querySelector("#detail-facilities").textContent = field.facilities || "Belum ada informasi fasilitas.";
    document.querySelector("#detail-hours").textContent = `${field.openTime}–${field.closeTime}`;
    const visual = document.querySelector(".field-detail-visual");
    if (field.photo) {
      const image = document.createElement("img");
      image.className = "field-photo";
      image.src = field.photo;
      image.alt = `Foto ${field.name}`;
      visual.prepend(image);
    }
    document.querySelector("#detail-price").textContent = `${new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(field.price)} / jam`;

    const dateInput = document.querySelector("#booking-date");
    const timeSelect = document.querySelector("#booking-time");
    const form = document.querySelector("#booking-form");
    const message = document.querySelector("#booking-message");
    const paymentInstructions = document.querySelector("#payment-instructions");
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    dateInput.min = today;
    dateInput.value = today;

    const updateTimeOptions = async () => {
      try {
        timeSelect.replaceChildren();
        const slots = await window.DioFidBookingStore.getSlots(field, dateInput.value);
        const firstAvailable = slots.find((slot) => slot.available);

        if (slots.length === 0) {
          timeSelect.add(new Option("Tidak ada slot pada jam operasional", ""));
          timeSelect.disabled = true;
          return;
        }

        slots.forEach((slot) => {
          const option = new Option(
            slot.available ? slot.time : `${slot.time} — ${slot.reason}`,
            slot.time
          );
          option.disabled = !slot.available;
          timeSelect.add(option);
        });
        timeSelect.disabled = !firstAvailable;
        timeSelect.value = firstAvailable ? firstAvailable.time : "";
        message.textContent = "";
        message.classList.remove("is-error");
      } catch (error) {
        message.textContent = error.message || "Jadwal tidak dapat dimuat.";
        message.classList.add("is-error");
        timeSelect.disabled = true;
      }
    };

    dateInput.addEventListener("change", updateTimeOptions);
    await updateTimeOptions();

    const showPaymentInstructions = async (booking) => {
      paymentInstructions.hidden = false;
      document.querySelector("#payment-total").textContent = new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
      }).format(booking.price);

      try {
        const { settings } = await window.DioFidAuth.request("payment-settings");
        const qrisOption = document.querySelector("#customer-qris-option");
        const bankOption = document.querySelector("#customer-bank-option");
        const qrisImage = document.querySelector("#customer-qris-image");
        const hasQris = Boolean(settings.qrisImage);
        const hasBank = Boolean(settings.bankName && settings.accountNumber && settings.accountHolder);
        qrisOption.hidden = !hasQris;
        bankOption.hidden = !hasBank;
        document.querySelector("#payment-unavailable").hidden = hasQris || hasBank;
        document.querySelector("#payment-load-error").hidden = true;

        if (hasQris) qrisImage.src = settings.qrisImage;
        if (hasBank) {
          document.querySelector("#customer-bank-name").textContent = settings.bankName;
          document.querySelector("#customer-account-number").textContent = settings.accountNumber;
          document.querySelector("#customer-account-holder").textContent = settings.accountHolder;
        }
      } catch (error) {
        const loadError = document.querySelector("#payment-load-error");
        loadError.textContent = `Informasi pembayaran tidak dapat dimuat: ${error.message}`;
        loadError.hidden = false;
      }
    };

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.classList.remove("is-error");
      try {
        const booking = await window.DioFidBookingStore.createBooking({
          fieldId: field.id,
          date: dateInput.value,
          time: timeSelect.value
        });
        message.textContent = `Pemesanan ${field.name} pada ${booking.date}, ${booking.time} berhasil dikirim dan menunggu konfirmasi admin.`;
        form.querySelectorAll("input, select, button").forEach((control) => { control.disabled = true; });
        await showPaymentInstructions(booking);
      } catch (error) {
        message.textContent = error.message || "Pemesanan tidak dapat disimpan.";
        message.classList.add("is-error");
        await updateTimeOptions();
      }
    });
  } catch (error) {
    errorMessage.textContent = error.message || "Data lapangan tidak dapat dimuat.";
    errorMessage.hidden = false;
  }
});
