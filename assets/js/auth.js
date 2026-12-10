(() => {
  const apiUrl = new URL("../../api/index.php", document.currentScript.src);
  const request = async (action, options = {}) => {
    const url = new URL(apiUrl);
    url.searchParams.set("action", action);
    Object.entries(options.query || {}).forEach(([key, value]) => {
      url.searchParams.set(key, value);
    });

    const response = await fetch(url, {
      method: options.method || "GET",
      credentials: "same-origin",
      headers: options.body ? { "Content-Type": "application/json" } : {},
      ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Permintaan tidak dapat diproses.");
    }
    return result;
  };

  const USERS_KEY = "diofid-arena-users";
  const SESSION_KEY = "diofid-arena-session";
  const ADMIN_EMAIL = "admin@diofidarena.com";

  const getUsers = () => {
    const stored = localStorage.getItem(USERS_KEY);
    if (!stored) return [];

    const users = JSON.parse(stored);
    if (!Array.isArray(users)) throw new Error("Data akun tidak valid.");
    return users;
  };

  const getStoredSession = () => {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (!stored) return null;

    try {
      const session = JSON.parse(stored);
      if (session && ["admin", "user"].includes(session.role)) return session;
    } catch (error) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }

    sessionStorage.removeItem(SESSION_KEY);
    return null;
  };

  const setSession = (user) => {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      name: user.name,
      email: user.email,
      role: user.role
    }));
  };

  const hashPassword = async (password) => {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error("Browser tidak mendukung penyimpanan kata sandi yang aman. Buka melalui localhost atau HTTPS.");
    }

    const bytes = new TextEncoder().encode(password);
    const digest = await window.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  };

  const getCurrentCustomer = () => {
    const session = getStoredSession();
    if (!session || session.role !== "user" || typeof session.email !== "string") {
      throw new Error("Sesi pelanggan tidak valid. Silakan masuk kembali.");
    }

    const email = session.email.trim().toLowerCase();
    const account = getUsers().find((user) =>
      user &&
      user.role === "user" &&
      typeof user.email === "string" &&
      user.email.toLowerCase() === email
    );
    if (!account) throw new Error("Data profil tidak ditemukan. Silakan masuk kembali.");
    return { session, account };
  };

  const loadCustomerProfile = () => {
    const { account } = getCurrentCustomer();
    return {
      name: account.name,
      email: account.email,
      phone: typeof account.phone === "string" ? account.phone : ""
    };
  };

  const updateCustomerProfile = async (profile) => {
    if (!profile || typeof profile !== "object") {
      throw new Error("Data profil tidak valid.");
    }

    const { session } = getCurrentCustomer();
    const name = typeof profile.name === "string" ? profile.name.trim() : "";
    const email = typeof profile.email === "string" ? profile.email.trim().toLowerCase() : "";
    const phone = typeof profile.phone === "string" ? profile.phone.trim() : "";
    const currentPassword = typeof profile.currentPassword === "string" ? profile.currentPassword : "";
    const newPassword = typeof profile.newPassword === "string" ? profile.newPassword : "";

    if (name.length < 2 || name.length > 60) {
      throw new Error("Nama harus terdiri dari 2 sampai 60 karakter.");
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Masukkan alamat email yang valid.");
    }
    const phoneDigits = phone.replace(/\D/g, "");
    if (phone.length > 24 ||
      (phone && (!/^[0-9+()\-\s]+$/.test(phone) || phoneDigits.length < 8 || phoneDigits.length > 15))) {
      throw new Error("Masukkan nomor telepon yang valid (8–15 digit).");
    }
    if (!newPassword && currentPassword) {
      throw new Error("Isi kata sandi baru untuk mengubah kata sandi.");
    }
    if (newPassword && newPassword.length < 8) {
      throw new Error("Kata sandi baru harus terdiri dari minimal 8 karakter.");
    }
    if (newPassword && !currentPassword) {
      throw new Error("Masukkan kata sandi saat ini untuk mengubah kata sandi.");
    }

    const users = getUsers();
    const sessionEmail = session.email.trim().toLowerCase();
    const accountIndex = users.findIndex((user) =>
      user &&
      user.role === "user" &&
      typeof user.email === "string" &&
      user.email.toLowerCase() === sessionEmail
    );
    if (accountIndex < 0) throw new Error("Data profil tidak ditemukan. Silakan masuk kembali.");
    if (email === ADMIN_EMAIL || users.some((user, index) =>
      index !== accountIndex &&
      user &&
      typeof user.email === "string" &&
      user.email.toLowerCase() === email
    )) {
      throw new Error("Email tersebut sudah digunakan.");
    }

    const account = users[accountIndex];
    if (newPassword) {
      const currentPasswordHash = await hashPassword(currentPassword);
      if (currentPasswordHash !== account.passwordHash) {
        throw new Error("Kata sandi saat ini tidak sesuai.");
      }
    }

    const updatedAccount = { ...account, name, email, phone };
    if (newPassword) updatedAccount.passwordHash = await hashPassword(newPassword);
    users[accountIndex] = updatedAccount;

    const previousUsers = localStorage.getItem(USERS_KEY);
    const previousSession = sessionStorage.getItem(SESSION_KEY);
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
      setSession(updatedAccount);
    } catch (error) {
      const restoreErrors = [];
      [
        [localStorage, USERS_KEY, previousUsers],
        [sessionStorage, SESSION_KEY, previousSession]
      ].forEach(([storage, key, value]) => {
        try {
          if (value === null) storage.removeItem(key);
          else storage.setItem(key, value);
        } catch (restoreError) {
          restoreErrors.push(restoreError.message);
        }
      });
      if (restoreErrors.length) {
        throw new Error("Profil gagal disimpan dan pemulihan data otomatis tidak berhasil. Muat ulang halaman dan periksa kembali akun Anda.");
      }
      throw error;
    }

    return { name, email, phone };
  };

  window.DioFidAuth = {
    request,
    getSession: async () => (await request("session")).user,
    loadCustomerProfile,
    updateCustomerProfile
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
      if (email === ADMIN_EMAIL) {
        showMessage("Email tersebut sudah terdaftar.", false);
        return;
      }

      const { user } = await request("register", {
        method: "POST",
        body: { name, email, password }
      });
      goToRolePage(user.role);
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
