document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("#profile-form");
  const message = document.querySelector("#profile-message");
  const submitButton = form.querySelector('button[type="submit"]');

  const showMessage = (text, isError = false) => {
    message.textContent = text;
    message.classList.toggle("is-error", isError);
  };

  try {
    const profile = window.DioFidAuth.loadCustomerProfile();
    form.elements.name.value = profile.name;
    form.elements.email.value = profile.email;
    form.elements.phone.value = profile.phone;
  } catch (error) {
    form.hidden = true;
    showMessage(error.message || "Profil tidak dapat dimuat.", true);
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("");
    submitButton.disabled = true;

    try {
      const newPassword = form.elements.newPassword.value;
      const confirmPassword = form.elements.confirmPassword.value;
      if (newPassword !== confirmPassword) {
        throw new Error("Konfirmasi kata sandi baru tidak sama.");
      }

      const profile = await window.DioFidAuth.updateCustomerProfile({
        name: form.elements.name.value,
        email: form.elements.email.value,
        phone: form.elements.phone.value,
        currentPassword: form.elements.currentPassword.value,
        newPassword
      });
      document.querySelectorAll("[data-session-name]").forEach((element) => {
        element.textContent = profile.name;
      });
      form.elements.currentPassword.value = "";
      form.elements.newPassword.value = "";
      form.elements.confirmPassword.value = "";
      showMessage("Profil berhasil diperbarui.");
    } catch (error) {
      showMessage(error.message || "Profil tidak dapat diperbarui.", true);
    } finally {
      submitButton.disabled = false;
    }
  });
});
