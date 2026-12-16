document.addEventListener("DOMContentLoaded", async () => {
  const content = document.querySelector("#reservation-content");
  const errorMessage = document.querySelector("#reservation-error");

  const formatPrice = (price) => new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(price);

  const formatDate = (date) => {
    const [year, month, day] = date.split("-").map(Number);
    const parsedDate = new Date(year, month - 1, day);
    if (!Number.isFinite(parsedDate.getTime())) return date;
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(parsedDate);
  };

  try {
    const session = await window.DioFidAuth.getSession();
    if (!session || session.role !== "user" || typeof session.email !== "string") {
      throw new Error("Sesi pelanggan tidak valid. Silakan masuk kembali.");
    }

    const bookingId = new URLSearchParams(window.location.search).get("bookingId");
    const customerEmail = session.email.trim().toLowerCase();
    const booking = (await window.DioFidBookingStore.loadBookings())
      .find((item) => item.id === bookingId && item.customerEmail.toLowerCase() === customerEmail);
    if (!booking) throw new Error("Bukti reservasi tidak ditemukan untuk akun ini.");

    const statusLabels = {
      pending: "Menunggu pembayaran",
      confirmed: "Diterima",
      cancelled: "Dibatalkan (riwayat)",
      rejected: "Ditolak (riwayat)"
    };
    const startHour = Number(booking.time.split(":")[0]);
    const endTime = booking.endTime ||
      (startHour === 23 ? "24:00" : `${String(startHour + 1).padStart(2, "0")}:00`);
    const reservationCode = booking.code.trim();
    if (!reservationCode) throw new Error("Kode booking tidak tersedia. Silakan hubungi pengelola.");

    document.title = `Bukti Reservasi ${booking.id} | DioFid Arena`;
    document.querySelector("#reservation-code").textContent = reservationCode.toUpperCase();
    document.querySelector("#reservation-customer").textContent = booking.customerName;
    document.querySelector("#reservation-field").textContent = booking.fieldName;
    document.querySelector("#reservation-date").textContent = formatDate(booking.date);
    document.querySelector("#reservation-time").textContent = `${booking.time}–${endTime}`;
    document.querySelector("#reservation-total").textContent = formatPrice(booking.price);
    document.querySelector("#reservation-status").textContent = statusLabels[booking.status];
    document.querySelector("#print-reservation").addEventListener("click", () => window.print());
    content.hidden = false;
  } catch (error) {
    errorMessage.textContent = error.message || "Bukti reservasi tidak dapat dimuat.";
    errorMessage.hidden = false;
  }
});
