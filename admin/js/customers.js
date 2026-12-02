(() => {
  document.addEventListener("DOMContentLoaded", () => {
    const tableBody = document.getElementById("customer-list");
    const message = document.getElementById("customer-message");

    window.DioFidAuth.request("customers").then(({ customers }) => {

      if (customers.length === 0) {
        message.textContent = "Belum ada pelanggan terdaftar.";
        return;
      }

      customers.forEach((customer) => {
        const row = document.createElement("tr");
        const name = document.createElement("td");
        const email = document.createElement("td");
        name.textContent = customer.name;
        email.textContent = customer.email;
        row.append(name, email);
        tableBody.append(row);
      });
    }).catch((error) => {
      message.textContent = error.message || "Data pelanggan tidak dapat dimuat.";
    });
  });
})();
