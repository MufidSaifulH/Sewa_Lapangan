(() => {
  const request = (...args) => window.DioFidAuth.request(...args);
  const loadBookings = async () => (await request("bookings")).bookings;
  const getSlots = async (field, date) => (await request("slots", {
    query: { fieldId: field.id, date }
  })).slots;
  const createBooking = async ({ fieldId, date, time, endTime }) => {
    const startHour = Number(time.split(":")[0]);
    const endHour = endTime === "24:00" ? 24 : Number(endTime.split(":")[0]);
    const { booking } = await request("bookings", {
      method: "POST",
      body: { fieldId, date, time, duration: endHour - startHour }
    });
    return booking;
  };
  const updateStatus = (id, status) => request("bookings", {
    method: "PUT",
    body: { id, status }
  });
  const setPaymentMethod = (id, paymentMethod) => request("payment-method", {
    method: "POST",
    body: { bookingId: id, paymentMethod }
  });

  window.DioFidBookingStore = {
    loadBookings,
    getSlots,
    createBooking,
    updateStatus,
    setPaymentMethod
  };
})();
