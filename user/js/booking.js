document.addEventListener("DOMContentLoaded", async () => {
  const fieldId = new URLSearchParams(window.location.search).get("id");
  const fieldContent = document.querySelector("#detail-content");
  const errorMessage = document.querySelector("#detail-error");

  try {
    const fields = await window.DioFidFields.loadFields();
    const field = fields.find((item) => item.id === fieldId);
    if (!field) {
      errorMessage.textContent = "Lapangan tidak ditemukan.";
      errorMessage.hidden = false;
      return;
    }

    fieldContent.hidden = false;
    document.title = `${field.name} | DioFid Arena`;
    document.querySelector("#detail-title").textContent = field.name;
    document.querySelector("#detail-sport-visual").textContent = field.sport;
    document.querySelector("#detail-type").textContent = `${field.sport} · ${field.type}`;
    document.querySelector("#detail-sport").textContent = field.sport;
    const mapLocation = field.location || window.DioFidFields.defaultLocation;
    document.querySelector("#detail-location").textContent = mapLocation;
    document.querySelector("#detail-description").textContent = field.description;
    document.querySelector("#detail-facilities").textContent = field.facilities || "Belum ada informasi fasilitas.";
    document.querySelector("#detail-hours").textContent = "08:00–22:00";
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
    const mapQuery = encodeURIComponent(mapLocation);
    document.querySelector("#detail-map-frame").src = `https://www.google.com/maps?q=${mapQuery}&output=embed`;
    document.querySelector("#detail-map-link").href =
      `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;
    document.querySelector("#detail-map").hidden = false;

    const dateInput = document.querySelector("#booking-date");
    const timeSelect = document.querySelector("#booking-time");
    const endTimeSelect = document.querySelector("#booking-end-time");
    const form = document.querySelector("#booking-form");
    const message = document.querySelector("#booking-message");
    const summary = document.querySelector("#booking-summary");
    const money = new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    });
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    dateInput.min = today;
    dateInput.value = today;

    const updateTimeOptions = async () => {
      try {
        timeSelect.replaceChildren();
        const slots = await window.DioFidBookingStore.getSlots(field, dateInput.value);
        const firstAvailable = slots.find((slot) => slot.available);

        if (!firstAvailable) {
          timeSelect.add(new Option("Tidak ada jam tersedia pada tanggal ini", ""));
          timeSelect.disabled = true;
          endTimeSelect.add(new Option("Tidak ada jam tersedia", ""));
          endTimeSelect.disabled = true;
          updateSummary();
          return;
        }

        timeSelect.add(new Option("Pilih jam mulai", ""));
        slots.forEach((slot) => {
          const option = new Option(
            slot.available ? slot.time : `${slot.time} — ${slot.reason}`,
            slot.time
          );
          option.disabled = !slot.available;
          timeSelect.add(option);
        });
        timeSelect.disabled = false;
        timeSelect.value = firstAvailable.time;
        updateEndTimeOptions(slots);
        message.textContent = "";
        message.classList.remove("is-error");
      } catch (error) {
        message.textContent = error.message || "Jadwal tidak dapat dimuat.";
        message.classList.add("is-error");
        timeSelect.disabled = true;
        endTimeSelect.disabled = true;
        summary.hidden = true;
      }
    };

    const updateSummary = () => {
      const start = Number(timeSelect.value.split(":")[0]);
      const end = endTimeSelect.value === "24:00"
        ? 24
        : Number(endTimeSelect.value.split(":")[0]);
      const duration = end - start;
      if (!dateInput.value || !timeSelect.value || !endTimeSelect.value || duration < 1) {
        summary.hidden = true;
        return;
      }

      const [year, month, day] = dateInput.value.split("-").map(Number);
      const formattedDate = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
      }).format(new Date(year, month - 1, day));
      document.querySelector("#booking-summary-schedule").textContent =
        `${formattedDate}, ${timeSelect.value}–${endTimeSelect.value}`;
      document.querySelector("#booking-summary-duration").textContent = `${duration} jam`;
      document.querySelector("#booking-summary-total").textContent = money.format(field.price * duration);
      summary.hidden = false;
    };

    const updateEndTimeOptions = (slots) => {
      endTimeSelect.replaceChildren();
      endTimeSelect.add(new Option("Pilih jam selesai", ""));
      if (!timeSelect.value) {
        endTimeSelect.disabled = true;
        updateSummary();
        return;
      }
      const startMinutes = Number(timeSelect.value.split(":")[0]) * 60;
      let firstAvailableEnd = "";
      for (let endMinutes = startMinutes + 60; endMinutes <= 24 * 60; endMinutes += 60) {
        const endTime = endMinutes === 24 * 60
          ? "24:00"
          : `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:00`;
        const rangeSlots = slots.filter((slot) => {
          const slotStart = Number(slot.time.split(":")[0]) * 60;
          return slotStart >= startMinutes && slotStart < endMinutes;
        });
        const available = rangeSlots.length === (endMinutes - startMinutes) / 60 &&
          rangeSlots.every((slot) => slot.available);
        const option = new Option(available ? endTime : `${endTime} — jam terpakai`, endTime);
        option.disabled = !available;
        endTimeSelect.add(option);
        if (available && !firstAvailableEnd) firstAvailableEnd = endTime;
      }
      endTimeSelect.disabled = !firstAvailableEnd;
      endTimeSelect.value = firstAvailableEnd;
      updateSummary();
    };

    dateInput.addEventListener("change", updateTimeOptions);
    timeSelect.addEventListener("change", async () => {
      try {
        updateEndTimeOptions(await window.DioFidBookingStore.getSlots(field, dateInput.value));
      } catch (error) {
        message.textContent = error.message || "Jadwal tidak dapat dimuat.";
        message.classList.add("is-error");
      }
    });
    endTimeSelect.addEventListener("change", updateSummary);
    await updateTimeOptions();

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.classList.remove("is-error");
      try {
        const session = await window.DioFidAuth.getSession();
        if (!session || session.role !== "user") {
          throw new Error("Sesi pelanggan tidak valid. Silakan masuk kembali.");
        }
        const [year, month, day] = dateInput.value.split("-").map(Number);
        const formattedDate = new Intl.DateTimeFormat("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric"
        }).format(new Date(year, month - 1, day));
        const endTime = endTimeSelect.value;
        const total = money.format(field.price * (Number(endTime.slice(0, 2)) - Number(timeSelect.value.slice(0, 2))));
        const confirmed = window.confirm([
          "Konfirmasi pesanan lapangan?",
          `Nama: ${session.name}`,
          `Lapangan: ${field.name}`,
          `Jadwal: ${formattedDate}, ${timeSelect.value}–${endTime}`,
          `Total: ${total}`,
          "",
          "Pilih OK untuk menyimpan pesanan dan membuat kode booking otomatis, atau Batal untuk kembali mengubah jadwal."
        ].join("\n"));
        if (!confirmed) return;

        const booking = await window.DioFidBookingStore.createBooking({
          fieldId: field.id,
          date: dateInput.value,
          time: timeSelect.value,
          endTime: endTimeSelect.value
        });
        window.location.assign(`payment.html?bookingId=${encodeURIComponent(booking.id)}`);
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
