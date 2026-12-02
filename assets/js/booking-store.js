(() => {
  const loadBookings = async () => (await window.DioFidAuth.request("bookings")).bookings;

  const getSlots = async (field, date) => (await window.DioFidAuth.request("slots", {
    query: { fieldId: field.id, date }
  })).slots;

  const createBooking = async ({ fieldId, date, time, duration = 1 }) =>
    (await window.DioFidAuth.request("bookings", {
      method: "POST",
      body: { fieldId, date, time, duration }
    })).booking;

  const updateStatus = async (id, status) => {
    await window.DioFidAuth.request("bookings", {
      method: "PUT",
      body: { id, status }
    });
  };

  window.DioFidBookingStore = { loadBookings, getSlots, createBooking, updateStatus };
})();
