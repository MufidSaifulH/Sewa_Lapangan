(() => {
  const formatPrice = (price) => `Rp ${new Intl.NumberFormat("id-ID").format(price)}`;
  const formatDate = (date, time) => {
    const [year, month, day] = date.split("-").map(Number);
    return `${new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(year, month - 1, day))}, ${time}`;
  };

  const render = async () => {
    const body = document.getElementById("booking-list");
    const message = document.getElementById("booking-message");
    body.replaceChildren();
    const bookings = (await window.DioFidBookingStore.loadBookings())
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    if (bookings.length === 0) {
      message.textContent = "Belum ada pemesanan. Pemesanan dari pelanggan akan tampil di sini.";
      return;
    }

    message.textContent = "";
    bookings.forEach((booking) => {
      const row = document.createElement("tr");
      [
        booking.customerName,
        booking.customerEmail,
        booking.code,
        booking.fieldName,
        formatDate(booking.date, booking.endTime ? `${booking.time}–${booking.endTime}` : booking.time),
        formatPrice(booking.price),
        booking.paymentMethod === "qris"
          ? "QRIS"
          : booking.paymentMethod === "transfer"
            ? "Transfer bank"
            : booking.paymentMethod === "simulasi"
              ? "Simulasi"
              : "Belum dipilih"
      ].forEach((value, index) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        if (index === 2) cell.className = "booking-code-cell";
        row.append(cell);
      });

      const statusCell = document.createElement("td");
      const status = document.createElement("span");
      status.className = `booking-status-label is-${booking.status}`;
      status.textContent = booking.status === "confirmed"
        ? "Diterima"
        : booking.status === "pending"
          ? "Menunggu pembayaran"
          : booking.status === "cancelled"
            ? "Dibatalkan (riwayat)"
            : "Ditolak (riwayat)";
      statusCell.append(status);
      row.append(statusCell);
      body.append(row);
    });
  };

  document.addEventListener("DOMContentLoaded", () => {
    render().catch((error) => {
      document.getElementById("booking-message").textContent = error.message || "Data pemesanan tidak dapat dimuat.";
    });
  });
})();
