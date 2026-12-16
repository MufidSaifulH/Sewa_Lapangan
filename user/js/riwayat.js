document.addEventListener("DOMContentLoaded", async () => {
  const list = document.querySelector("#history-list");
  const empty = document.querySelector("#history-empty");
  const message = document.querySelector("#history-message");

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

  const addDetail = (details, label, value, isTotal = false) => {
    const row = document.createElement("div");
    if (isTotal) row.className = "transaction-total";
    const term = document.createElement("dt");
    term.textContent = label;
    const description = document.createElement("dd");
    description.textContent = value;
    row.append(term, description);
    details.append(row);
  };

  try {
    const session = await window.DioFidAuth.getSession();
    if (!session || session.role !== "user" || typeof session.email !== "string") {
      throw new Error("Sesi pelanggan tidak valid. Silakan masuk kembali.");
    }

    const bookings = (await window.DioFidBookingStore.loadBookings())
      .filter((booking) => booking.customerEmail.toLowerCase() === session.email.trim().toLowerCase())
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

    if (bookings.length === 0) {
      empty.hidden = false;
      return;
    }

    bookings.forEach((booking) => {
      const card = document.createElement("article");
      card.className = "transaction-card";

      const heading = document.createElement("div");
      heading.className = "transaction-card-heading";
      const titleGroup = document.createElement("div");
      const title = document.createElement("h2");
      title.textContent = booking.fieldName;
      const reference = document.createElement("p");
      reference.className = "transaction-reference";
      reference.textContent = `Kode booking: ${booking.code}`;
      titleGroup.append(title, reference);

      const status = document.createElement("span");
      const statusLabels = {
        pending: "Menunggu pembayaran",
        confirmed: "Diterima",
        cancelled: "Dibatalkan (riwayat)",
        rejected: "Ditolak (riwayat)"
      };
      status.className = `transaction-status is-${booking.status}`;
      status.textContent = statusLabels[booking.status];
      heading.append(titleGroup, status);

      const details = document.createElement("dl");
      details.className = "transaction-details";
      addDetail(details, "Tanggal sewa", formatDate(booking.date));
      addDetail(details, "Waktu sewa", booking.endTime
        ? `${booking.time}–${booking.endTime}`
        : booking.time);
      addDetail(details, "Metode pembayaran", booking.paymentMethod === "qris"
        ? "QRIS"
        : booking.paymentMethod === "transfer"
          ? "Transfer bank"
          : "Belum dipilih");
      addDetail(details, "Total biaya", formatPrice(booking.price), true);

      const proofLink = document.createElement("a");
      proofLink.className = "book-button guide-link transaction-proof-link";
      proofLink.href = `bukti-reservasi.html?bookingId=${encodeURIComponent(booking.id)}`;
      proofLink.textContent = "Lihat bukti reservasi";

      card.append(heading, details);
      if (booking.status === "pending") {
        const paymentLink = document.createElement("a");
        paymentLink.className = "book-button transaction-proof-link";
        paymentLink.href = `payment.html?bookingId=${encodeURIComponent(booking.id)}`;
        paymentLink.textContent = "Lanjutkan pembayaran";
        card.append(paymentLink);
      }
      card.append(proofLink);
      list.append(card);
    });
  } catch (error) {
    message.textContent = error.message || "Riwayat transaksi tidak dapat dimuat.";
    message.classList.add("is-error");
  }
});
