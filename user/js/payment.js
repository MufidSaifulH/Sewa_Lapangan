document.addEventListener("DOMContentLoaded", async () => {
  const content = document.querySelector("#payment-content");
  const errorMessage = document.querySelector("#payment-error");
  const message = document.querySelector("#payment-message");
  const form = document.querySelector("#payment-form");
  const proofLink = document.querySelector("#reservation-proof-link");

  try {
    const session = await window.DioFidAuth.getSession();
    if (!session || session.role !== "user" || typeof session.email !== "string") {
      throw new Error("Sesi pelanggan tidak valid. Silakan masuk kembali.");
    }

    const bookingId = new URLSearchParams(window.location.search).get("bookingId");
    const booking = (await window.DioFidBookingStore.loadBookings())
      .find((item) => item.id === bookingId);
    if (!booking) throw new Error("Pemesanan tidak ditemukan untuk akun ini.");

    const settings = await window.DioFidPaymentStore.loadSettings();
    const availableMethods = window.DioFidPaymentStore.getAvailableMethods(settings);
    if (availableMethods.length === 0) {
      throw new Error("Admin belum menyiapkan metode pembayaran. Silakan hubungi pengelola.");
    }
    content.hidden = false;
    document.querySelector("#payment-field").textContent = booking.fieldName;
    const [year, month, day] = booking.date.split("-").map(Number);
    document.querySelector("#payment-date").textContent = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(new Date(year, month - 1, day));
    const startHour = Number(booking.time.split(":")[0]);
    const endTime = booking.endTime ||
      (startHour === 23 ? "24:00" : `${String(startHour + 1).padStart(2, "0")}:00`);
    document.querySelector("#payment-time").textContent =
      `${booking.time}–${endTime}`;
    const endHour = endTime === "24:00"
      ? 24
      : Number(endTime.split(":")[0]);
    document.querySelector("#payment-duration").textContent =
      `${endHour - startHour} jam`;
    document.querySelector("#payment-total").textContent = new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(booking.price);

    const methodList = document.querySelector("#payment-methods");
    const instructions = document.querySelector("#payment-instructions");
    const selectedMethod = availableMethods.includes(booking.paymentMethod)
      ? booking.paymentMethod
      : availableMethods[0];
    availableMethods.forEach((method) => {
      const label = document.createElement("label");
      label.className = "payment-method";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "paymentMethod";
      input.value = method;
      input.checked = method === selectedMethod;
      input.addEventListener("change", () => renderInstructions(method));
      const text = document.createElement("span");
      text.textContent = method === "qris" ? "QRIS" : "Transfer bank";
      label.append(input, text);
      methodList.append(label);
    });

    const renderInstructions = (method) => {
      instructions.replaceChildren();
      if (method === "qris") {
        const heading = document.createElement("h3");
        heading.textContent = "Pindai kode QRIS";
        const image = document.createElement("img");
        image.className = "payment-qris-image";
        image.src = settings.qrisImage;
        image.alt = "Kode QRIS pembayaran DioFid Arena";
        instructions.append(heading, image);
        return;
      }

      const heading = document.createElement("h3");
      heading.textContent = "Transfer ke rekening berikut";
      const details = document.createElement("dl");
      details.className = "payment-account";
      [
        ["Bank", settings.bankName],
        ["Nomor rekening", settings.accountNumber],
        ["Atas nama", settings.accountName]
      ].forEach(([label, value]) => {
        const row = document.createElement("div");
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = value;
        row.append(term, description);
        details.append(row);
      });
      instructions.append(heading, details);
    };

    renderInstructions(selectedMethod);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.classList.remove("is-error");
      try {
        const selected = form.elements.paymentMethod.value;
        if (!availableMethods.includes(selected)) {
          throw new Error("Pilih metode pembayaran yang tersedia.");
        }
        await window.DioFidBookingStore.setPaymentMethod(booking.id, selected);
        message.textContent = `Metode ${selected === "qris" ? "QRIS" : "transfer bank"} tersimpan. Silakan lakukan pembayaran sesuai instruksi di atas.`;
        proofLink.href = `bukti-reservasi.html?bookingId=${encodeURIComponent(booking.id)}`;
        proofLink.hidden = false;
      } catch (error) {
        message.textContent = error.message || "Pilihan pembayaran tidak dapat disimpan.";
        message.classList.add("is-error");
      }
    });
  } catch (error) {
    errorMessage.textContent = error.message || "Halaman pembayaran tidak dapat dimuat.";
    errorMessage.hidden = false;
  }
});
