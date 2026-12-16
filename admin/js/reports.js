(() => {
  const money = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  });

  const formatDate = (date, start, end) => {
    const [year, month, day] = date.split("-").map(Number);
    const formatted = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric"
    }).format(new Date(year, month - 1, day));
    return `${formatted}, ${start}–${end}`;
  };

  const paymentLabel = (method) => ({
    qris: "QRIS",
    transfer: "Transfer bank",
    simulasi: "Simulasi"
  }[method] || "Belum dipilih");

  const statusLabel = (status) => ({
    confirmed: "Diterima",
    pending: "Menunggu pembayaran",
    cancelled: "Dibatalkan (riwayat)",
    rejected: "Ditolak (riwayat)"
  }[status] || "Tidak diketahui");

  document.addEventListener("DOMContentLoaded", async () => {
    const monthInput = document.getElementById("report-month");
    const allMonthsButton = document.getElementById("report-all-months");
    const list = document.getElementById("report-booking-list");
    const message = document.getElementById("report-message");
    const now = new Date();
    monthInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    try {
      const bookings = (await window.DioFidBookingStore.loadBookings())
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

      const render = () => {
        const month = monthInput.value;
        const filtered = bookings.filter((booking) => !month || booking.date.startsWith(month));
        const confirmed = filtered.filter((booking) => booking.status === "confirmed");
        const pending = filtered.filter((booking) => booking.status === "pending");
        document.getElementById("report-booking-count").textContent = String(filtered.length);
        document.getElementById("report-confirmed-count").textContent = String(confirmed.length);
        document.getElementById("report-pending-count").textContent = String(pending.length);
        document.getElementById("report-revenue").textContent =
          money.format(confirmed.reduce((total, booking) => total + booking.price, 0));

        list.replaceChildren();
        filtered.forEach((booking) => {
          const row = document.createElement("tr");
          [
            booking.code,
            booking.customerName,
            booking.fieldName,
            formatDate(booking.date, booking.time, booking.endTime),
            paymentLabel(booking.paymentMethod),
            money.format(booking.price),
            statusLabel(booking.status)
          ].forEach((value, index) => {
            const cell = document.createElement("td");
            cell.textContent = value;
            if (index === 0) cell.className = "booking-code-cell";
            row.append(cell);
          });
          list.append(row);
        });
        message.textContent = filtered.length ? "" : "Tidak ada transaksi pada periode ini.";
      };

      monthInput.addEventListener("change", render);
      allMonthsButton.addEventListener("click", () => {
        monthInput.value = "";
        render();
      });
      render();
    } catch (error) {
      message.textContent = error.message || "Laporan tidak dapat dimuat.";
      message.classList.add("is-error");
    }
  });
})();
