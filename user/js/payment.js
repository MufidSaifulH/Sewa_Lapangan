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
    if (!booking.code) throw new Error("Kode booking tidak tersedia. Silakan hubungi pengelola.");

    const settings = await window.DioFidPaymentStore.loadSettings();
    const availableMethods = window.DioFidPaymentStore.getAvailableMethods(settings);
    const paymentMethods = availableMethods.length > 0 ? [...availableMethods] : ["simulasi"];
    if (booking.paymentMethod === "simulasi" && !paymentMethods.includes("simulasi")) {
      paymentMethods.push("simulasi");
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
    document.querySelector("#payment-code").textContent = booking.code;

    const methodList = document.querySelector("#payment-methods");
    const instructions = document.querySelector("#payment-instructions");
    const selectedMethod = paymentMethods.includes(booking.paymentMethod)
      ? booking.paymentMethod
      : paymentMethods[0];
    paymentMethods.forEach((method) => {
      const label = document.createElement("label");
      label.className = "payment-method";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "paymentMethod";
      input.value = method;
      input.checked = method === selectedMethod;
      input.addEventListener("change", () => renderInstructions(method));
      const text = document.createElement("span");
      text.textContent = method === "qris" ? "QRIS" : method === "transfer" ? "Transfer bank" : "Pembayaran simulasi";
      label.append(input, text);
      methodList.append(label);
    });

    const renderInstructions = (method) => {
      instructions.replaceChildren();
      if (method === "simulasi") {
        const heading = document.createElement("h3");
        heading.textContent = "Pembayaran simulasi";
        const note = document.createElement("p");
        note.textContent = "Tidak ada transaksi sungguhan. Tekan tombol konfirmasi setelah memilih metode ini untuk langsung menerima booking.";
        instructions.append(heading, note);
        return;
      }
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
    proofLink.href = `bukti-reservasi.html?bookingId=${encodeURIComponent(booking.id)}`;

    const showPaymentAccepted = () => {
      message.textContent = "Pembayaran simulasi diterima. Booking Anda sekarang berstatus diterima.";
      proofLink.hidden = false;
      form.querySelectorAll("input[name='paymentMethod'], button[type='submit']")
        .forEach((control) => { control.disabled = true; });
      form.querySelector('[type="submit"]').textContent = "Booking diterima";
    };

    if (booking.status === "confirmed") showPaymentAccepted();

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (booking.status === "confirmed") return;
      message.classList.remove("is-error");
      try {
        const selected = form.elements.paymentMethod.value;
        if (!paymentMethods.includes(selected)) {
          throw new Error("Pilih metode pembayaran yang tersedia.");
        }
        await window.DioFidBookingStore.confirmPayment(booking.id, selected);
        booking.status = "confirmed";
        showPaymentAccepted();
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
