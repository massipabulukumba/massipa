
(() => {
  const user = MASSIPA.requireAuth();
  if (!user) return;

  const $ = (id) => document.getElementById(id);
  const toast = (msg) => {
    const t = $("toast");
    t.textContent = msg;
    t.style.display = "block";
    setTimeout(() => t.style.display = "none", 2400);
  };

  $("userName").textContent = user.username;
  $("userRole").textContent = user.role === "admin" ? "Admin" : "Operator";
  $("roleHint").textContent = user.role === "admin"
    ? "Admin: buat operator, input semua jenis, hapus PERKARA"
    : "Operator: input semua jenis, tanpa akses hapus PERKARA";

  if (user.role === "admin") {
    $("accountsNav").style.display = "flex";
  }

  // Logout
  $("logoutBtn").addEventListener("click", () => {
    MASSIPA.clearAuth();
    window.location.href = "/login.html";
  });

  // Routing
  const views = ["overview","new","cases","accounts"];
  function setRoute(route){
    views.forEach(v => {
      const el = document.getElementById("view-"+v);
      if (el) el.style.display = (v === route) ? "block" : "none";
    });
    document.querySelectorAll("#sideNav a").forEach(a => {
      a.classList.toggle("active", a.dataset.route === route);
    });
    if (route === "overview") loadOverview();
    if (route === "cases") loadCases();
    if (route === "accounts" && user.role === "admin") loadUsers();
    if (route === "new") initMapOnce();
  }

  window.addEventListener("hashchange", () => {
    const route = (location.hash || "#overview").replace("#","");
    if (route === "accounts" && user.role !== "admin") return setRoute("overview");
    if (!views.includes(route)) return setRoute("overview");
    setRoute(route);
  });

  // Search
  let currentQuery = "";
  $("q").addEventListener("input", (e) => {
    currentQuery = e.target.value.trim();
    if ((location.hash || "#overview") === "#cases") loadCases();
  });

  $("refreshBtn")?.addEventListener("click", loadCases);

  // Charts
  let chartType = null;
  let chartStatus = null;

  async function loadOverview(){
    try{
      const stats = await MASSIPA.api("/stats.php", { method:"GET" });
      $("kpiTotal").textContent = stats.kpis.total;
      $("kpiNew").textContent = stats.kpis.new;
      $("kpiDone").textContent = stats.kpis.done;

      // type chart
      const typeCtx = document.getElementById("chartType");
      if (chartType) chartType.destroy();
      chartType = new Chart(typeCtx, {
        type: "doughnut",
        data: {
          labels: stats.by_type.labels,
          datasets: [{ data: stats.by_type.values }]
        },
        options: { plugins:{ legend:{ position:"bottom" } } }
      });

      // status chart
      const statusCtx = document.getElementById("chartStatus");
      if (chartStatus) chartStatus.destroy();
      chartStatus = new Chart(statusCtx, {
        type: "bar",
        data: {
          labels: stats.by_status.labels,
          datasets: [{ data: stats.by_status.values }]
        },
        options: {
          plugins:{ legend:{ display:false } },
          scales:{ y:{ beginAtZero:true, ticks:{ precision:0 } } }
        }
      });

      // latest table
      const tbody = document.querySelector("#latestTable tbody");
      tbody.innerHTML = "";
      stats.latest.forEach(r => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${escapeHtml(r.ticket)}</td>
          <td>${escapeHtml(cap(r.type))}</td>
          <td>${pill(r.status)}</td>
          <td>${escapeHtml(r.alamat || "-")}</td>
          <td>${escapeHtml(r.created_at_local)}</td>
        `;
        tbody.appendChild(tr);
      });
    } catch(e){
      toast("Gagal memuat ringkasan: " + e.message);
    }
  }

  function cap(s){ return (s||"").charAt(0).toUpperCase() + (s||"").slice(1); }
  function escapeHtml(s){
    return String(s ?? "").replace(/[&<>"']/g, (m)=>({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[m]));
  }
  function pill(status){
    const st = (status||"").toLowerCase();
    let cls = "new"; let label="Baru";
    if (st === "proses") { cls="proc"; label="Proses"; }
    if (st === "selesai") { cls="done"; label="Selesai"; }
    return `<span class="pill ${cls}">${label}</span>`;
  }

  // Cases list
  async function loadCases(){
    try{
      const data = await MASSIPA.api("/cases_list.php?q="+encodeURIComponent(currentQuery), { method:"GET" });
      const tbody = document.querySelector("#casesTable tbody");
      tbody.innerHTML = "";

      data.items.forEach(r => {
        const canDeletePerkara = (user.role === "admin" && r.type === "perkara");
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${escapeHtml(r.ticket)}</td>
          <td>${escapeHtml(cap(r.type))}</td>
          <td>${escapeHtml(r.nama)}</td>
          <td>${pill(r.status)}</td>
          <td>${escapeHtml(r.alamat || "-")}<br/><span class="small">${escapeHtml(r.lat)}, ${escapeHtml(r.lng)}</span></td>
          <td><a class="btn" style="padding:8px 10px;border-radius:10px" href="${escapeHtml(r.file_url)}" target="_blank" rel="noreferrer">PDF</a></td>
          <td style="white-space:nowrap">
            <select data-action="status" data-id="${r.id}" class="btn" style="padding:8px 10px;border-radius:10px">
              <option value="baru" ${r.status==="baru"?"selected":""}>Baru</option>
              <option value="proses" ${r.status==="proses"?"selected":""}>Proses</option>
              <option value="selesai" ${r.status==="selesai"?"selected":""}>Selesai</option>
            </select>
            ${canDeletePerkara ? `<button data-action="delete" data-id="${r.id}" class="btn" style="padding:8px 10px;border-radius:10px">Hapus</button>` : ``}
          </td>
        `;
        tbody.appendChild(tr);
      });

      // bind actions
      tbody.querySelectorAll("[data-action='status']").forEach(sel => {
        sel.addEventListener("change", async (e) => {
          const id = e.target.dataset.id;
          const status = e.target.value;
          try{
            await MASSIPA.api("/cases_update_status.php", { method:"POST", body: JSON.stringify({ id, status }) });
            toast("Status diperbarui");
            loadOverview();
          } catch(err){ toast("Gagal: " + err.message); }
        });
      });
      tbody.querySelectorAll("[data-action='delete']").forEach(btn => {
        btn.addEventListener("click", async (e) => {
          const id = e.target.dataset.id;
          if (!confirm("Hapus PERKARA ini? Tindakan tidak bisa dibatalkan.")) return;
          try{
            await MASSIPA.api("/cases_delete.php", { method:"POST", body: JSON.stringify({ id }) });
            toast("Perkara dihapus");
            loadCases();
            loadOverview();
          } catch(err){ toast("Gagal: " + err.message); }
        });
      });
    } catch(e){
      toast("Gagal memuat daftar: " + e.message);
    }
  }

  // Accounts (admin)
  async function loadUsers(){
    try{
      const data = await MASSIPA.api("/users_list.php", { method:"GET" });
      const tbody = document.querySelector("#usersTable tbody");
      tbody.innerHTML = "";
      data.items.forEach(u => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td>${escapeHtml(u.username)}</td><td>${escapeHtml(cap(u.role))}</td><td>${escapeHtml(u.created_at_local)}</td>`;
        tbody.appendChild(tr);
      });
    } catch(e){
      toast("Gagal memuat akun: " + e.message);
    }
  }

  document.getElementById("userForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (user.role !== "admin") return;
    const fd = new FormData(e.target);
    const username = (fd.get("username")||"").toString().trim();
    const password = (fd.get("password")||"").toString();
    try{
      await MASSIPA.api("/users_create.php", { method:"POST", body: JSON.stringify({ username, password }) });
      e.target.reset();
      toast("Operator dibuat");
      loadUsers();
    } catch(err){
      toast("Gagal: " + err.message);
    }
  });

  // Map (Leaflet) + sync coords
  let mapInited = false;
  let map = null;
  let marker = null;

  function initMapOnce(){
    if (mapInited) return;
    mapInited = true;

    const latInput = document.getElementById("lat");
    const lngInput = document.getElementById("lng");

    const defaultLat = -5.4660;
    const defaultLng = 120.0110;

    map = L.map("map", { zoomControl:true }).setView([defaultLat, defaultLng], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap"
    }).addTo(map);

    marker = L.marker([defaultLat, defaultLng], { draggable:true }).addTo(map);

    function setInputs(lat, lng){
      latInput.value = (+lat).toFixed(6);
      lngInput.value = (+lng).toFixed(6);
    }
    function setMarker(lat, lng){
     _req(lat); _req(lng);
      marker.setLatLng([lat, lng]);
      map.panTo([lat, lng], { animate:true, duration:0.25 });
    }

    function _req(v){
      if (!Number.isFinite(+v)) throw new Error("Koordinat tidak valid");
    }

    // click map -> inputs
    map.on("click", (e) => {
      const lat = e.latlng.lat;
      const lng = e.latlng.lng;
      setMarker(lat, lng);
      setInputs(lat, lng);
    });

    // drag marker -> inputs
    marker.on("dragend", () => {
      const p = marker.getLatLng();
      setInputs(p.lat, p.lng);
    });

    // inputs -> marker (debounced)
    let timer = null;
    function onInput(){
      clearTimeout(timer);
      timer = setTimeout(() => {
        const lat = parseFloat(latInput.value);
        const lng = parseFloat(lngInput.value);
        if (Number.isFinite(lat) && Number.isFinite(lng)) setMarker(lat, lng);
      }, 250);
    }
    latInput.addEventListener("input", onInput);
    lngInput.addEventListener("input", onInput);

    setInputs(defaultLat, defaultLng);
  }

  // New case submit
  document.getElementById("resetBtn")?.addEventListener("click", () => {
    document.getElementById("caseForm")?.reset();
  });

  document.getElementById("caseForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    initMapOnce();

    const pdf = document.getElementById("pdf").files?.[0];
    if (!pdf) return toast("PDF wajib diunggah");
    if (pdf.type !== "application/pdf") return toast("Dokumen harus PDF");
    const max = 6 * 1024 * 1024;
    if (pdf.size > max) return toast("Ukuran PDF melebihi 6 MB");

    const fd = new FormData(e.target);
    // Map uses names lat/lng already
    fd.set("pdf", pdf);

    try{
      await MASSIPA.api("/cases_create.php", { method:"POST", body: fd, headers:{} });
      toast("Kasus tersimpan");
      e.target.reset();
      loadOverview();
      location.hash = "#cases";
    } catch(err){
      toast("Gagal: " + err.message);
    }
  });

  // initial route
  const initial = (location.hash || "#overview").replace("#","");
  setRoute(views.includes(initial) ? initial : "overview");
})();
