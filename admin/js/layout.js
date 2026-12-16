(() => {
  const links = [
    {
      id: "dashboard",
      label: "Dashboard",
      href: "index.html",
      icon: '<rect x="3" y="3" width="8" height="8" rx="1.5"></rect><rect x="13" y="3" width="8" height="5" rx="1.5"></rect><rect x="13" y="10" width="8" height="11" rx="1.5"></rect><rect x="3" y="13" width="8" height="8" rx="1.5"></rect>'
    },
    {
      id: "fields",
      label: "Lapangan",
      href: "fields.html",
      icon: '<rect x="3" y="4" width="18" height="16" rx="1.5"></rect><path d="M12 4v16M3 12h18M8 4a8 8 0 0 1 0 16M16 4a8 8 0 0 0 0 16"></path>'
    },
    {
      id: "bookings",
      label: "Pemesanan",
      href: "bookings.html",
      icon: '<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M16 3v4M8 3v4M3 10h18M8 14h3M8 17h6"></path>'
    },
    {
      id: "customers",
      label: "Pelanggan",
      href: "customers.html",
      icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="10" cy="7" r="4"></circle><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"></path>'
    },
    {
      id: "reports",
      label: "Laporan",
      href: "reports.html",
      icon: '<path d="M4 19V5M4 19h17"></path><path d="m7 15 4-4 3 2 6-7"></path>'
    },
    {
      id: "settings",
      label: "Pengaturan pembayaran",
      href: "settings.html",
      icon: '<circle cx="12" cy="12" r="3"></circle><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.8Z"></path>'
    },
  ];

  const sidebar = document.querySelector("[data-admin-sidebar]");
  const currentPage = document.body.dataset.adminPage;
  const title = document.querySelector("[data-admin-page-title]");

  if (!sidebar || !currentPage) return;

  const navItems = links.map((link) => {
    const current = link.id === currentPage;
    return `<li><a class="nav-link${current ? " active" : ""}" href="${link.href}"${current ? ' aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${link.icon}</svg>${link.label}</a></li>`;
  }).join("");

  sidebar.innerHTML = `
    <a class="brand" href="index.html" aria-label="DioFid Arena, halaman admin">
      <img class="brand-mark" src="../assets/logo.svg" alt="">
      <span>DioFid Arena</span>
    </a>
    <p class="nav-label">Menu utama</p>
    <nav aria-label="Menu utama"><ul class="nav-list">${navItems}</ul></nav>
    <div class="sidebar-bottom">
      <div class="admin-profile">
        <span class="avatar" aria-hidden="true">AD</span>
        <div>
          <p class="profile-name" data-session-name>Admin DioFid Arena</p>
          <p class="profile-role">Administrator</p>
        </div>
        <button class="logout-button" type="button" data-logout>Keluar</button>
      </div>
    </div>`;

  const currentTitle = document.querySelector("[data-admin-current-title]");
  if (currentTitle && title) currentTitle.textContent = title.textContent;

  const today = document.querySelector("[data-admin-today]");
  if (today) {
    today.textContent = new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(new Date());
  }

  const notificationLink = document.querySelector(".notification");
  if (notificationLink) {
    const wrapper = document.createElement("div");
    wrapper.className = "notification-wrapper";
    notificationLink.parentNode.insertBefore(wrapper, notificationLink);

    const button = document.createElement("button");
    button.type = "button";
    button.className = notificationLink.className;
    button.setAttribute("aria-label", "Notifikasi booking menunggu pembayaran");
    button.setAttribute("aria-expanded", "false");
    button.title = "Booking menunggu pembayaran";
    button.innerHTML = notificationLink.innerHTML;

    const count = document.createElement("span");
    count.className = "notification-count";
    count.hidden = true;
    button.append(count);

    const panel = document.createElement("section");
    panel.className = "notification-panel";
    panel.hidden = true;
    panel.setAttribute("aria-label", "Booking yang menunggu pembayaran");
    const heading = document.createElement("h2");
    heading.textContent = "Menunggu pembayaran pelanggan";
    const message = document.createElement("p");
    message.className = "notification-message";
    message.textContent = "Memuat notifikasi...";
    const list = document.createElement("ul");
    const allBookings = document.createElement("a");
    allBookings.href = "bookings.html";
    allBookings.textContent = "Buka semua pemesanan";
    panel.append(heading, message, list, allBookings);
    wrapper.append(button, panel);

    button.addEventListener("click", () => {
      const isOpen = !panel.hidden;
      panel.hidden = isOpen;
      button.setAttribute("aria-expanded", String(!isOpen));
    });
    document.addEventListener("click", (event) => {
      if (!wrapper.contains(event.target)) {
        panel.hidden = true;
        button.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("DOMContentLoaded", async () => {
      try {
        const { bookings } = await window.DioFidAuth.request("bookings");
        const pending = bookings.filter((booking) => booking.status === "pending");
        count.textContent = String(pending.length);
        count.hidden = pending.length === 0;
        button.title = `${pending.length} booking menunggu pembayaran`;
        list.replaceChildren();
        if (pending.length === 0) {
          message.textContent = "Tidak ada booking yang menunggu pembayaran.";
          return;
        }

        message.textContent = `${pending.length} booking menunggu pelanggan menyelesaikan simulasi pembayaran.`;
        pending.slice(0, 5).forEach((booking) => {
          const item = document.createElement("li");
          const link = document.createElement("a");
          link.href = "bookings.html";
          link.textContent = `${booking.customerName} · ${booking.fieldName} · ${booking.code}`;
          item.append(link);
          list.append(item);
        });
      } catch (error) {
        message.textContent = error.message || "Notifikasi tidak dapat dimuat.";
      }
    });
  }
})();
