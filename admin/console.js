"use strict";
(function () {
  var el = function (id) { return document.getElementById(id); };
  var base = document.body.dataset.staffBase || "";
  var state = {
    session: null,
    inboxOffset: 0,
    albumRevision: null,
    albumPhotos: [],
    mediaItems: [],
    staffList: [],
    membersList: [],
    activeWorkspace: ""
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;" }[char];
    });
  }

  function setStatus(message, isError) {
    var notice = el("notice");
    if (!notice) return;
    notice.textContent = message || "";
    notice.classList.toggle("is-error", !!isError);
  }

  window.adminSetStatus = setStatus;

  function checkSession(response) {
    if (response.status === 401) {
      location.replace(base || "/login");
      return false;
    }
    return true;
  }

  function mediaPreviewUrl(url) {
    var text = String(url || "");
    if (base && text.indexOf("/media/") === 0) return base + text;
    return text;
  }

  async function api(path, method, data) {
    method = method || "GET";
    var headers = { "X-CSRF-Token": (state.session && state.session.csrf) || "" };
    var options = { method: method, headers: headers, credentials: "same-origin", cache: "no-store" };
    if (data !== undefined) {
      headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(data);
    } else if (method !== "GET" && method !== "HEAD" && method !== "DELETE") {
      headers["Content-Type"] = "application/json";
    }
    var response = await fetch(base + "/" + path, options);
    checkSession(response);
    if (!response.ok) {
      var errPayload = {};
      try { errPayload = await response.json(); } catch (e) {}
      if (response.status === 409) {
        if (errPayload.usedIn) {
          throw new Error("Նկարը օգտագործվում է հետևյալ բաժիններում՝ " + errPayload.usedIn.join(", "));
        }
        throw new Error("Տվյալները փոխվել են։ Պահեք ձեր պատճենը և վերաբացեք բաժինը։");
      }
      if (response.status === 400) {
        throw new Error("Ստուգեք դաշտերը (պարտադիր ID/slug, վավեր հղումներ և առանց <HTML> թեգերի)։");
      }
      if (response.status === 403) {
        throw new Error("Հասանելիությունը մերժված է կամ CSRF նշանը հնացել է։ Թարմացրեք էջը։");
      }
      throw new Error(errPayload.error || ("Սխալ " + response.status));
    }
    if (method === "PUT" && path.indexOf("documents/") === 0) {
      try { localStorage.setItem("smarttech.cms.updated", String(Date.now())); } catch (e) {}
    }
    return response.status === 204 ? null : response.json();
  }

  async function uploadMediaFile(file) {
    if (!file) throw new Error("Ընտրեք նկարը։");
    if (file.size > 6 * 1024 * 1024) throw new Error("Նկարը պետք է լինի մինչև 6MB։");
    var headers = { "X-CSRF-Token": (state.session && state.session.csrf) || "" };
    if (file.type) headers["Content-Type"] = file.type;
    var response = await fetch(base + "/media", {
      method: "POST",
      headers: headers,
      credentials: "same-origin",
      body: file
    });
    checkSession(response);
    if (!response.ok) {
      throw new Error("Նկարը չի վերբեռնվել։ Ստուգեք չափը (մինչև 6MB) և ձևաչափը (JPG/PNG/WEBP)։");
    }
    return response.json();
  }

  window.SmartTechStaffApi = {
    collectionIds: function () { return (state.session && state.session.names) || []; },
    getDocument: function (name) { return api("documents/" + encodeURIComponent(name)); },
    putDocument: function (name, doc) { return api("documents/" + encodeURIComponent(name), "PUT", doc); },
    uploadMedia: uploadMediaFile,
    mediaPreviewUrl: mediaPreviewUrl,
    onDocumentSaved: function (name) {
      if (name === "photos") loadAlbum().catch(function () {});
    }
  };

  function closeSidebar() {
    var sidebar = el("admin-sidebar");
    var toggle = el("admin-sidebar-toggle");
    if (sidebar) sidebar.classList.remove("is-open");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
  }

  function setupSidebar() {
    var sidebar = el("admin-sidebar");
    var toggle = el("admin-sidebar-toggle");
    if (!sidebar || !toggle) return;
    toggle.addEventListener("click", function () {
      var open = sidebar.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("click", function (event) {
      if (window.innerWidth > 820 || !sidebar.classList.contains("is-open")) return;
      if (sidebar.contains(event.target) || toggle.contains(event.target)) return;
      closeSidebar();
    });
  }

  function switchWorkspace(name) {
    state.activeWorkspace = name;
    ["cms", "media", "album", "inbox", "staff"].forEach(function (tabName) {
      var panel = el("workspace-" + tabName);
      var tab = el("tab-" + tabName);
      if (panel) panel.hidden = tabName !== name;
      if (tab) tab.classList.toggle("is-active", tabName === name);
    });
    var collections = el("admin-sidebar-collections");
    if (collections) collections.hidden = name !== "cms";

    if (name === "cms" && window.SmartTechAdminCms) window.SmartTechAdminCms.open();
    if (name === "media") loadMedia().catch(function (err) { setStatus(err.message, true); });
    if (name === "album") loadAlbum().catch(function (err) { setStatus(err.message, true); });
    if (name === "inbox") loadInbox().catch(function (err) { setStatus(err.message, true); });
    if (name === "staff") loadStaff().catch(function (err) { setStatus(err.message, true); });
    closeSidebar();
  }

  window.adminSwitchWorkspace = switchWorkspace;

  function renderMedia() {
    var list = el("media-list");
    var count = el("media-count");
    if (count) count.textContent = String(state.mediaItems.length);
    if (!list) return;
    if (!state.mediaItems.length) {
      list.innerHTML = '<p class="admin-empty">Բազայում դեռ նկարներ չկան։</p>';
      return;
    }
    list.innerHTML = state.mediaItems.map(function (item) {
      var kb = Math.max(1, Math.round((item.bytes || 0) / 1024));
      return '<article class="admin-media-card">' +
        '<img src="' + escapeHtml(mediaPreviewUrl(item.url)) + '" alt="" loading="lazy" decoding="async">' +
        '<div class="admin-media-meta">' +
          '<strong>' + escapeHtml(item.id.slice(0, 8)) + '.webp</strong>' +
          '<small>' + escapeHtml(item.url + " · " + kb + " KB") + '</small>' +
          '<div class="admin-media-actions">' +
            '<button type="button" data-copy-media="' + escapeHtml(item.url) + '">Պատճենել URL</button>' +
            '<button type="button" data-delete-media="' + escapeHtml(item.id) + '">Ջնջել</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join("");
  }

  async function loadMedia() {
    setStatus("Նկարները բեռնվում են...");
    var payload = await api("media");
    state.mediaItems = (payload && payload.items) || [];
    renderMedia();
    setStatus("");
  }

  function setupMedia() {
    var form = el("media-upload-form");
    var list = el("media-list");
    var refresh = el("media-refresh");
    if (refresh) refresh.addEventListener("click", function () { loadMedia().catch(function (err) { setStatus(err.message, true); }); });

    if (form) {
      form.addEventListener("submit", async function (event) {
        event.preventDefault();
        var fileInput = el("media-file");
        var file = fileInput && fileInput.files && fileInput.files[0];
        if (!file) return setStatus("Ընտրեք նկարը։", true);
        var btn = form.querySelector("button[type=submit]");
        if (btn) btn.disabled = true;
        setStatus("Նկարը բեռնվում է MySQL...");
        try {
          var uploaded = await uploadMediaFile(file);
          form.reset();
          await loadMedia();
          setStatus("Նկարը վերբեռնվել է՝ " + uploaded.url);
        } catch (err) {
          setStatus(err.message, true);
        } finally {
          if (btn) btn.disabled = false;
        }
      });
    }

    if (list) {
      list.addEventListener("click", async function (event) {
        var copyBtn = event.target.closest("[data-copy-media]");
        if (copyBtn) {
          var url = copyBtn.getAttribute("data-copy-media") || "";
          try {
            await navigator.clipboard.writeText(url);
            setStatus("Հղումը պատճենված է՝ " + url);
          } catch (e) {
            setStatus("Հղումը՝ " + url);
          }
          return;
        }
        var delBtn = event.target.closest("[data-delete-media]");
        if (!delBtn) return;
        var id = delBtn.getAttribute("data-delete-media");
        if (!id || !window.confirm("Ջնջե՞լ այս նկարը բազայից։")) return;
        delBtn.disabled = true;
        try {
          await api("media/" + encodeURIComponent(id), "DELETE");
          state.mediaItems = state.mediaItems.filter(function (item) { return item.id !== id; });
          renderMedia();
          setStatus("Նկարը ջնջված է։");
        } catch (err) {
          delBtn.disabled = false;
          setStatus(err.message, true);
        }
      });
    }
  }

  function renderAlbum() {
    var list = el("album-list");
    var count = el("album-count");
    if (count) count.textContent = String(state.albumPhotos.length);
    if (!list) return;
    if (!state.albumPhotos.length) {
      list.innerHTML = '<p class="admin-empty">Ալբոմում դեռ լուսանկարներ չկան։</p>';
      return;
    }
    list.innerHTML = state.albumPhotos.map(function (photo) {
      return '<article class="admin-photo-card">' +
        '<img src="' + escapeHtml(mediaPreviewUrl(photo.image)) + '" alt="' + escapeHtml(photo.caption || photo.title || "Album") + '" loading="lazy" decoding="async">' +
        '<div class="admin-photo-meta">' +
          '<small>' + escapeHtml(photo.section === "current" ? "Ընթացիկ" : "Ավարտված") + '</small>' +
          '<strong>' + escapeHtml(photo.title || "Smart Tech") + '</strong>' +
          '<span>' + escapeHtml(photo.caption || photo.status || "") + '</span>' +
          '<button type="button" data-delete-album-photo="' + escapeHtml(photo.id) + '">Ջնջել</button>' +
        '</div>' +
      '</article>';
    }).join("");
  }

  async function loadAlbum() {
    var doc = await api("documents/photos");
    state.albumRevision = doc.revision;
    state.albumPhotos = Array.isArray(doc.body) ? doc.body : [];
    renderAlbum();
  }

  function setupAlbum() {
    var form = el("album-form");
    var list = el("album-list");
    var refresh = el("album-refresh");
    if (refresh) refresh.addEventListener("click", function () { loadAlbum().catch(function (err) { setStatus(err.message, true); }); });

    if (form) {
      form.addEventListener("submit", async function (event) {
        event.preventDefault();
        var fileInput = el("album-file");
        var file = fileInput && fileInput.files && fileInput.files[0];
        if (!file) return setStatus("Ընտրեք նկարը։", true);
        var btn = form.querySelector("button[type=submit]");
        if (btn) btn.disabled = true;
        setStatus("Նկարը բեռնվում է ալբոմ...");
        try {
          var uploaded = await uploadMediaFile(file);
          var doc = await api("documents/photos");
          var photos = Array.isArray(doc.body) ? doc.body.slice() : [];
          var section = el("album-section").value || "projects";
          var title = el("album-title").value.trim();
          var caption = el("album-caption").value.trim() || title;
          var status = el("album-status").value.trim() || (section === "current" ? "Ընթացիկ աշխատանք" : "Ավարտված աշխատանք");
          photos.unshift({
            id: crypto.randomUUID(),
            image: uploaded.url,
            title: title,
            caption: caption,
            section: section,
            status: status,
            createdAt: new Date().toISOString()
          });
          await api("documents/photos", "PUT", { revision: doc.revision, body: photos });
          form.reset();
          await loadAlbum();
          setStatus("Նկարն ավելացվել է ալբոմում։");
        } catch (err) {
          setStatus(err.message, true);
        } finally {
          if (btn) btn.disabled = false;
        }
      });
    }

    if (list) {
      list.addEventListener("click", async function (event) {
        var btn = event.target.closest("[data-delete-album-photo]");
        if (!btn) return;
        var id = btn.getAttribute("data-delete-album-photo");
        if (!id || !window.confirm("Ջնջե՞լ այս լուսանկարը ալբոմից։")) return;
        btn.disabled = true;
        try {
          var doc = await api("documents/photos");
          var next = (Array.isArray(doc.body) ? doc.body : []).filter(function (photo) { return photo.id !== id; });
          await api("documents/photos", "PUT", { revision: doc.revision, body: next });
          await loadAlbum();
          setStatus("Լուսանկարը ջնջվել է ալբոմից։");
        } catch (err) {
          btn.disabled = false;
          setStatus(err.message, true);
        }
      });
    }
  }

  function renderInbox(rows) {
    var list = el("inbox-list");
    var pageLabel = el("inbox-page");
    var prev = el("inbox-prev");
    var next = el("inbox-next");
    if (prev) prev.disabled = state.inboxOffset === 0;
    if (next) next.disabled = rows.length < 100;
    if (pageLabel) pageLabel.textContent = "Էջ " + (Math.floor(state.inboxOffset / 100) + 1) + " · " + rows.length + " դիմում";
    if (!list) return;
    list.replaceChildren();
    if (!rows.length) {
      var empty = document.createElement("p");
      empty.className = "admin-empty";
      empty.textContent = "Դիմումներ դեռ չկան։";
      list.append(empty);
      return;
    }
    rows.forEach(function (row) {
      var body = row.body || {};
      var card = document.createElement("article");
      card.className = "admin-card admin-message";
      var head = document.createElement("div");
      head.className = "admin-card-head";
      var title = document.createElement("h3");
      title.textContent = body.name || body.contact || ("Հայտ #" + String(row.id).slice(0, 8));
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "admin-btn-secondary";
      btn.textContent = row.handled ? "Վերաբացել" : "Փակել";
      btn.setAttribute("data-toggle-inbox", String(row.id));
      btn.setAttribute("data-handled", row.handled ? "1" : "0");
      head.append(title, btn);

      var meta = document.createElement("small");
      meta.textContent = [
        row.created_at ? new Date(row.created_at).toLocaleString("hy-AM") : "",
        body.source || "",
        body.page || "",
        row.handled ? "Մշակված է" : "Նոր"
      ].filter(Boolean).join(" · ");

      var contactLine = document.createElement("p");
      contactLine.textContent = [body.phone, body.email, body.contact].filter(Boolean).join(" · ");

      var summary = document.createElement("p");
      summary.className = "admin-message-body";
      summary.textContent = body.summary || body.message || JSON.stringify(body, null, 2);

      card.append(head, meta, contactLine, summary);
      list.append(card);
    });
  }

  async function loadInbox() {
    var rows = await api("inbox?offset=" + state.inboxOffset);
    renderInbox(Array.isArray(rows) ? rows : []);
  }

  function setupInbox() {
    var list = el("inbox-list");
    var refresh = el("inbox-refresh");
    var prev = el("inbox-prev");
    var next = el("inbox-next");
    if (refresh) refresh.addEventListener("click", function () { loadInbox().catch(function (err) { setStatus(err.message, true); }); });
    if (prev) prev.addEventListener("click", function () {
      state.inboxOffset = Math.max(0, state.inboxOffset - 100);
      loadInbox().catch(function (err) { setStatus(err.message, true); });
    });
    if (next) next.addEventListener("click", function () {
      state.inboxOffset += 100;
      loadInbox().catch(function (err) { setStatus(err.message, true); });
    });
    if (list) {
      list.addEventListener("click", async function (event) {
        var btn = event.target.closest("[data-toggle-inbox]");
        if (!btn) return;
        var id = btn.getAttribute("data-toggle-inbox");
        var handled = btn.getAttribute("data-handled") === "1";
        btn.disabled = true;
        try {
          await api("inbox/" + encodeURIComponent(id), "PUT", { handled: !handled });
          await loadInbox();
          setStatus("Դիմումի կարգավիճակը թարմացված է։");
        } catch (err) {
          btn.disabled = false;
          setStatus(err.message, true);
        }
      });
    }
  }

  function renderStaff() {
    var staffList = el("staff-list");
    var membersList = el("members-list");
    if (staffList) {
      if (!state.staffList.length) {
        staffList.innerHTML = '<p class="admin-empty">Աշխատակիցներ չկան։</p>';
      } else {
        staffList.innerHTML = state.staffList.map(function (item) {
          var isOwner = item.privilege === "owner";
          return '<article class="admin-user-card">' +
            '<span class="admin-user-avatar">' + escapeHtml(String(item.email || "S").charAt(0).toUpperCase()) + '</span>' +
            '<div class="admin-user-main">' +
              '<div class="admin-user-title"><strong>' + escapeHtml(item.email) + '</strong><span>' + escapeHtml(item.privilege) + '</span></div>' +
              '<small>' + (isOwner ? "Գլխավոր owner հաշիվ" : "Աշխատակցի մուտքի հաշիվ") + '</small>' +
            '</div>' +
            '<div class="admin-user-actions">' +
              (isOwner ? '<span class="admin-users-protected">Պաշտպանված է</span>' : '<button type="button" class="admin-btn-secondary" data-edit-staff="' + escapeHtml(item.email) + '">Խմբագրել</button>') +
            '</div>' +
          '</article>';
        }).join("");
      }
    }
    if (membersList) {
      if (!state.membersList.length) {
        membersList.innerHTML = '<p class="admin-empty">Կայքի անդամներ դեռ գրանցված չեն։</p>';
      } else {
        membersList.innerHTML = state.membersList.map(function (member) {
          return '<article class="admin-user-card">' +
            '<span class="admin-user-avatar">' + escapeHtml(String(member.username || member.id || "U").charAt(0).toUpperCase()) + '</span>' +
            '<div class="admin-user-main">' +
              '<div class="admin-user-title"><strong>' + escapeHtml(member.username || member.id) + '</strong><span>' + (member.blocked ? "Blocked" : "Active") + '</span></div>' +
              '<small>ID՝ ' + escapeHtml(member.id) + '</small>' +
            '</div>' +
            '<div class="admin-user-actions">' +
              '<button type="button" class="admin-btn-secondary" data-toggle-member="' + escapeHtml(member.id) + '" data-blocked="' + (member.blocked ? "1" : "0") + '">' +
                (member.blocked ? "Ապաարգելափակել" : "Արգելափակել") +
              '</button>' +
            '</div>' +
          '</article>';
        }).join("");
      }
    }
  }

  async function loadStaff() {
    var results = await Promise.all([api("staff"), api("members")]);
    state.staffList = Array.isArray(results[0]) ? results[0] : [];
    state.membersList = Array.isArray(results[1]) ? results[1] : [];
    renderStaff();
  }

  function setupStaff() {
    var form = el("staff-form");
    var cancelBtn = el("staff-cancel");
    var staffList = el("staff-list");
    var membersList = el("members-list");

    function resetForm() {
      if (!form) return;
      form.reset();
      if (cancelBtn) cancelBtn.hidden = true;
      var pw = el("staff-password");
      if (pw) pw.required = true;
    }

    if (cancelBtn) cancelBtn.addEventListener("click", resetForm);

    if (staffList) {
      staffList.addEventListener("click", function (event) {
        var btn = event.target.closest("[data-edit-staff]");
        if (!btn) return;
        var email = btn.getAttribute("data-edit-staff");
        var found = state.staffList.find(function (s) { return s.email === email; });
        if (!found) return;
        el("staff-email").value = found.email;
        el("staff-privilege").value = found.privilege;
        el("staff-password").value = "";
        el("staff-password").required = false;
        if (cancelBtn) cancelBtn.hidden = false;
        window.scrollTo(0, 0);
      });
    }

    if (membersList) {
      membersList.addEventListener("click", async function (event) {
        var btn = event.target.closest("[data-toggle-member]");
        if (!btn) return;
        var id = btn.getAttribute("data-toggle-member");
        var blocked = btn.getAttribute("data-blocked") === "1";
        btn.disabled = true;
        try {
          await api("members/" + encodeURIComponent(id), "PUT", { blocked: !blocked });
          await loadStaff();
          setStatus("Անդամի կարգավիճակը թարմացված է։");
        } catch (err) {
          btn.disabled = false;
          setStatus(err.message, true);
        }
      });
    }

    if (form) {
      form.addEventListener("submit", async function (event) {
        event.preventDefault();
        var body = {
          email: el("staff-email").value.trim(),
          privilege: el("staff-privilege").value
        };
        var pw = el("staff-password").value;
        if (pw) body.password = pw;
        var btn = form.querySelector("button[type=submit]");
        if (btn) btn.disabled = true;
        setStatus("Պահպանվում է...");
        try {
          await api("staff", "PUT", body);
          resetForm();
          await loadStaff();
          setStatus("Աշխատակցի տվյալները պահպանված են։");
        } catch (err) {
          setStatus(err.message, true);
        } finally {
          if (btn) btn.disabled = false;
        }
      });
    }
  }

  async function start() {
    setupSidebar();
    setupMedia();
    setupAlbum();
    setupInbox();
    setupStaff();

    document.querySelectorAll("[data-staff-workspace]").forEach(function (button) {
      button.addEventListener("click", function () {
        setStatus("");
        switchWorkspace(button.getAttribute("data-staff-workspace"));
      });
    });

    var logoutBtn = el("logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", async function () {
        try { await api("logout", "POST", {}); } catch (e) {}
        location.reload();
      });
    }

    state.session = await api("session");
    el("workspace").hidden = false;

    var actor = el("session-actor");
    var role = el("session-state");
    var expiry = el("session-expiry");
    if (actor && state.session.actor) actor.textContent = state.session.actor;
    if (role && state.session.role) role.textContent = "● " + state.session.role;
    if (expiry && state.session.expiresAt) expiry.textContent = "Մինչև " + new Date(state.session.expiresAt).toLocaleTimeString("hy-AM");

    var isSupportOnly = state.session.role === "support";
    var isOwner = state.session.role === "owner";
    var isEditorOnly = state.session.role === "editor";

    if (el("tab-cms")) el("tab-cms").hidden = isSupportOnly;
    if (el("tab-media")) el("tab-media").hidden = isSupportOnly;
    if (el("tab-album")) el("tab-album").hidden = isSupportOnly;
    if (el("tab-inbox")) el("tab-inbox").hidden = isEditorOnly;
    if (el("tab-staff")) el("tab-staff").hidden = !isOwner;

    if (window.SmartTechAdminCms && typeof window.SmartTechAdminCms.init === "function") {
      window.SmartTechAdminCms.init();
    }

    switchWorkspace(isSupportOnly ? "inbox" : "cms");
  }

  start().catch(function (err) {
    var workspace = el("workspace");
    if (workspace) workspace.hidden = false;
    setStatus(err && err.message ? err.message : "Չհաջողվեց բեռնել վահանակը", true);
  });
})();
