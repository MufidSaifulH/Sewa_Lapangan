(() => {
  const request = async (action, options = {}) => {
    const path = window.location.pathname;
    const nestedPagePath = path.replace(/\/(?:admin|user)\/[^/]+$/, "");
    const appPath = nestedPagePath === path ? path.replace(/\/[^/]*$/, "") : nestedPagePath;
    const url = new URL(`${appPath}/api/index.php`, window.location.origin);
    url.searchParams.set("action", action);
    Object.entries(options.query || {}).forEach(([key, value]) => url.searchParams.set(key, value));
    let response;
    try {
      response = await fetch(url, {
        method: options.method || "GET",
        credentials: "same-origin",
        headers: options.body === undefined ? {} : { "Content-Type": "application/json" },
        body: options.body === undefined ? undefined : JSON.stringify(options.body)
      });
    } catch (error) {
      throw new Error("Backend tidak dapat dihubungi. Jalankan aplikasi melalui server PHP dan pastikan MySQL aktif.");
    }

    if (!(response.headers.get("content-type") || "").includes("application/json")) {
      throw new Error("API PHP tidak merespons. Jangan gunakan Live Server (port 5500); jalankan aplikasi melalui server PHP.");
    }
    let result;
    try {
      result = await response.json();
    } catch (error) {
      throw new Error("Respons API tidak valid. Pastikan server PHP dan koneksi database berjalan.");
    }
    if (!response.ok) throw new Error(result.error || "Permintaan tidak dapat diproses.");
    return result;
  };

  window.DioFidAuth = {
    request,
    getSession: async () => (await request("session")).user
  };

  const goToRolePage = (role) => {
    window.location.replace(role === "admin" ? "admin/index.html" : "user/index.html");
  };

  const showMessage = (message, success) => {
    const output = document.getElementById("form-message");
    if (!output) return;
    output.textContent = message;
    output.classList.toggle("success", Boolean(success));
  };

  const switchMode = (mode) => {
    const isRegister = mode === "register";
    document.getElementById("login-form").hidden = isRegister;
    document.getElementById("register-form").hidden = !isRegister;
    document.getElementById("login-tab").classList.toggle("active", !isRegister);
    document.getElementById("register-tab").classList.toggle("active", isRegister);
    document.getElementById("login-tab").setAttribute("aria-selected", String(!isRegister));
    document.getElementById("register-tab").setAttribute("aria-selected", String(isRegister));
    document.getElementById("form-title").textContent = isRegister ? "Buat akun baru" : "Masuk ke akun";
    document.getElementById("form-description").textContent = isRegister
      ? "Daftar menggunakan nama, email, dan kata sandi."
      : "Gunakan email dan kata sandi akun Anda.";
    showMessage("", false);
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = form.elements.email.value.trim().toLowerCase();
    try {
      const { user } = await request("login", {
        method: "POST",
        body: { email, password: form.elements.password.value }
      });
      goToRolePage(user.role);
    } catch (error) {
      showMessage(error.message || "Tidak dapat memproses login. Coba lagi.", false);
    }
  };

  const handleRegistration = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim().toLowerCase();
    const password = form.elements.password.value;

    if (name.length < 2) {
      showMessage("Nama harus terdiri dari minimal 2 karakter.", false);
      return;
    }
    if (password.length < 8) {
      showMessage("Kata sandi harus terdiri dari minimal 8 karakter.", false);
      return;
    }
    try {
      await request("register", { method: "POST", body: { name, email, password } });
      goToRolePage("user");
    } catch (error) {
      showMessage(error.message || "Akun tidak dapat dibuat. Coba lagi.", false);
    }
  };

  const requireRole = async (role) => {
    try {
      const session = await window.DioFidAuth.getSession();
      if (!session || session.role !== role) {
        window.location.replace("../index.html");
        return;
      }

      document.documentElement.classList.add("authorized");
      document.querySelectorAll("[data-session-name]").forEach((element) => {
        element.textContent = session.name;
      });
    } catch (error) {
      window.location.replace("../index.html");
    }
  };

  const logout = async () => {
    try {
      await request("logout", { method: "POST" });
      window.location.replace("../index.html");
    } catch (error) {
      const output = document.getElementById("booking-message");
      if (output) output.textContent = error.message || "Tidak dapat keluar dari akun.";
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    const page = document.body.dataset.page;
    if (page === "auth") {
      document.documentElement.classList.add("authorized");
      document.querySelectorAll("[data-mode]").forEach((button) => {
        button.addEventListener("click", () => switchMode(button.dataset.mode));
      });
      document.getElementById("login-form").addEventListener("submit", handleLogin);
      document.getElementById("register-form").addEventListener("submit", handleRegistration);
      request("session").then(({ user }) => {
        if (user) {
          goToRolePage(user.role);
          return;
        }

        if (new URLSearchParams(window.location.search).get("mode") === "register") {
          switchMode("register");
        }
      }).catch((error) => showMessage(error.message || "Layanan akun tidak tersedia.", false));
      return;
    }

    if (page === "admin") requireRole("admin");
    if (page === "user") requireRole("user");
    document.querySelectorAll("[data-logout]").forEach((button) => {
      button.addEventListener("click", logout);
    });

    document.querySelectorAll("[data-book-field]").forEach((button) => {
      button.addEventListener("click", () => {
        const output = document.getElementById("booking-message");
        if (output) output.textContent = `${button.dataset.bookField} dipilih.`;
      });
    });
  });
})();
