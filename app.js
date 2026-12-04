/* ============================================================
   Date-Liste für Bianca — App Logic & Supabase Live-Sync
   ============================================================ */

(() => {
  "use strict";

  // Storage Keys
  const STORAGE_DATES = "bianca_dates_v1";
  const STORAGE_PARTNER = "bianca_partner_name_v1";
  const STORAGE_ACTIVE_USER = "bianca_active_user_v1";
  const STORAGE_SB = "bianca_supabase_cfg_v1";

  // Pre-configured Supabase Live-Sync (public client-side publishable key)
  const DEFAULT_SUPABASE_CONFIG = {
    url: "https://ntmqudrzqnjvryxdnnut.supabase.co",
    key: "sb_publishable_u1d_rm6xcBdBHDkq-1wvHQ_21v3k2aE"
  };

  const CATEGORIES = [
    "Alle",
    "Kulinarik",
    "Abenteuer",
    "Gemütlich",
    "Kultur",
    "Kurztrip",
    "Kreativ"
  ];

  const SUPABASE_SQL = `-- 1. Tabelle für Date-Ideen & Erinnerungen
create table if not exists public.dates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Kulinarik',
  location text default '',
  budget text default '€€',
  notes text default '',
  vote_bianca boolean not null default false,
  vote_partner boolean not null default false,
  is_done boolean not null default false,
  done_date date,
  rating smallint check (rating is null or (rating >= 1 and rating <= 5)),
  photos jsonb not null default '[]'::jsonb,
  created_by text not null default 'bianca',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Automatisches updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists dates_set_updated_at on public.dates;
create trigger dates_set_updated_at
  before update on public.dates
  for each row execute function public.set_updated_at();

-- 3. Row Level Security Policies
alter table public.dates enable row level security;

drop policy if exists "Public read dates" on public.dates;
create policy "Public read dates" on public.dates for select using (true);

drop policy if exists "Public insert dates" on public.dates;
create policy "Public insert dates" on public.dates for insert with check (true);

drop policy if exists "Public update dates" on public.dates;
create policy "Public update dates" on public.dates for update using (true) with check (true);

drop policy if exists "Public delete dates" on public.dates;
create policy "Public delete dates" on public.dates for delete using (true);

-- 4. Realtime Live-Sync aktivieren
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'dates'
  ) then
    alter publication supabase_realtime add table public.dates;
  end if;
end $$;

-- 5. Storage Bucket für Date-Fotos
insert into storage.buckets (id, name, public)
values ('date-photos', 'date-photos', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read date photos" on storage.objects;
create policy "Public read date photos"
  on storage.objects for select using (bucket_id = 'date-photos');

drop policy if exists "Public upload date photos" on storage.objects;
create policy "Public upload date photos"
  on storage.objects for insert with check (bucket_id = 'date-photos');

drop policy if exists "Public delete date photos" on storage.objects;
create policy "Public delete date photos"
  on storage.objects for delete using (bucket_id = 'date-photos');`;

  const STARTER_DATES = [
    {
      id: "11111111-1111-4111-8111-111111111101",
      title: "Picknick bei Sonnenuntergang am Wasser",
      category: "Gemütlich",
      location: "Lieblingsplatz am See",
      budget: "€",
      notes: "Decke, frische Erdbeeren, Sauerteigbrot, Käse und eine kleine Playlist mitnehmen.",
      vote_bianca: true,
      vote_partner: true,
      is_done: false,
      done_date: null,
      rating: null,
      photos: [],
      created_by: "bianca",
      created_at: new Date(Date.now() - 86400000 * 5).toISOString()
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      title: "Selbstgemachte Pasta & Weinabend",
      category: "Kulinarik",
      location: "Zuhause",
      budget: "€€",
      notes: "Teig von Grund auf selbst machen, Kerzen an, Handy weg und italienische Musik laufen lassen.",
      vote_bianca: true,
      vote_partner: true,
      is_done: false,
      done_date: null,
      rating: null,
      photos: [],
      created_by: "partner",
      created_at: new Date(Date.now() - 86400000 * 4).toISOString()
    },
    {
      id: "11111111-1111-4111-8111-111111111103",
      title: "Keramik bemalen im Atelier",
      category: "Kreativ",
      location: "Keramik-Café in der Stadt",
      budget: "€€",
      notes: "Jeder bemalt eine Tasse für den anderen — das Ergebnis wird erst beim Abholen enthüllt.",
      vote_bianca: true,
      vote_partner: false,
      is_done: false,
      done_date: null,
      rating: null,
      photos: [],
      created_by: "bianca",
      created_at: new Date(Date.now() - 86400000 * 3).toISOString()
    },
    {
      id: "11111111-1111-4111-8111-111111111104",
      title: "Spontaner Tagesausflug in die Berge",
      category: "Kurztrip",
      location: "Aussichtsgipfel & Hütte",
      budget: "€€",
      notes: "Früh losfahren, kleine Wanderung, Kaiserschmarrn auf der Hütte und abends müde zurück.",
      vote_bianca: false,
      vote_partner: true,
      is_done: false,
      done_date: null,
      rating: null,
      photos: [],
      created_by: "partner",
      created_at: new Date(Date.now() - 86400000 * 2).toISOString()
    },
    {
      id: "11111111-1111-4111-8111-111111111105",
      title: "Sonntags-Frühstück & Flohmarkt-Bummel",
      category: "Kultur",
      location: "Altstadt",
      budget: "€",
      notes: "Erst Cappuccino & Croissant, dann gemeinsam nach kleinen Schätzen stöbern.",
      vote_bianca: true,
      vote_partner: true,
      is_done: true,
      done_date: new Date(Date.now() - 86400000 * 7).toISOString().slice(0, 10),
      rating: 5,
      photos: [],
      created_by: "bianca",
      created_at: new Date(Date.now() - 86400000 * 8).toISOString()
    }
  ];

  // App State
  const state = {
    dates: [],
    activeUser: localStorage.getItem(STORAGE_ACTIVE_USER) || "bianca",
    partnerName: localStorage.getItem(STORAGE_PARTNER) || "Ich",
    filterTab: "all",
    filterCategory: "Alle",
    searchQuery: "",
    modalRating: null,
    modalPhotos: [], // array of { url: string, pendingFile?: Blob }
    detailDateId: null,
    rouletteMode: "open",
    rouletteWinnerId: null,
    rouletteSpinning: false,
    supabase: null,
    realtimeChannel: null,
    sbConfig: null, // { url, key }
    syncStatus: "local" // 'local' | 'live' | 'error'
  };

  // DOM Cache
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const dom = {
    switchBianca: $("#switch-bianca"),
    switchPartner: $("#switch-partner"),
    editPartnerNameBtn: $("#edit-partner-name-btn"),
    openSyncBtn: $("#open-sync-btn"),
    syncStatusLabel: $("#sync-status-label"),
    statTotal: $("#stat-total"),
    statMatches: $("#stat-matches"),
    statDone: $("#stat-done"),
    countAll: $("#count-all"),
    countMatch: $("#count-match"),
    countOpen: $("#count-open"),
    countDone: $("#count-done"),
    searchInput: $("#search-input"),
    categoryChips: $("#category-chips"),
    datesGrid: $("#dates-grid"),
    openAddBtn: $("#open-add-btn"),
    openRouletteBtn: $("#open-roulette-btn"),
    // Date Modal
    dateModalBackdrop: $("#date-modal-backdrop"),
    dateModalTitle: $("#date-modal-title"),
    dateForm: $("#date-form"),
    dateId: $("#date-id"),
    dateTitle: $("#date-title"),
    dateCategory: $("#date-category"),
    dateBudget: $("#date-budget"),
    dateLocation: $("#date-location"),
    dateNotes: $("#date-notes"),
    dateDone: $("#date-done"),
    doneFields: $("#done-fields"),
    dateDoneDate: $("#date-done-date"),
    modalStarRating: $("#modal-star-rating"),
    photoDropzone: $("#photo-dropzone"),
    photoInput: $("#photo-input"),
    modalPhotoThumbs: $("#modal-photo-thumbs"),
    deleteDateBtn: $("#delete-date-btn"),
    saveDateBtn: $("#save-date-btn"),
    // Detail Modal
    detailModalBackdrop: $("#detail-modal-backdrop"),
    detailTitle: $("#detail-title"),
    detailBody: $("#detail-body"),
    detailEditBtn: $("#detail-edit-btn"),
    // Roulette Modal
    rouletteModalBackdrop: $("#roulette-modal-backdrop"),
    rouletteCategory: $("#roulette-category"),
    rouletteStage: $("#roulette-stage"),
    rouletteResultTitle: $("#roulette-result-title"),
    rouletteResultMeta: $("#roulette-result-meta"),
    rouletteResultNotes: $("#roulette-result-notes"),
    rouletteSpinBtn: $("#roulette-spin-btn"),
    rouletteOpenDetailBtn: $("#roulette-open-detail-btn"),
    // Sync Modal
    syncModalBackdrop: $("#sync-modal-backdrop"),
    sbUrlInput: $("#sb-url-input"),
    sbKeyInput: $("#sb-key-input"),
    sbConnectBtn: $("#sb-connect-btn"),
    sbInviteBtn: $("#sb-invite-btn"),
    sbMigrateBtn: $("#sb-migrate-btn"),
    sbDisconnectBtn: $("#sb-disconnect-btn"),
    sqlPreview: $("#sql-preview"),
    copySqlBtn: $("#copy-sql-btn"),
    syncModalStatus: $("#sync-modal-status"),
    // Lightbox & Toast
    lightbox: $("#lightbox"),
    lightboxImg: $("#lightbox-img"),
    lightboxClose: $("#lightbox-close"),
    toastStack: $("#toast-stack")
  };

  /* ============================================================
     Utilities
     ============================================================ */

  function generateUUID() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDateDE(isoDate) {
    if (!isoDate) return "";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }

  function showToast(message) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    dom.toastStack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "opacity 0.2s ease, transform 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 2800);
  }

  function normalizePhotos(photos) {
    if (!Array.isArray(photos)) return [];
    return photos
      .map((p) => (typeof p === "string" ? p : p && p.url ? p.url : null))
      .filter(Boolean);
  }

  function compressImage(file, maxSize = 1400, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Datei konnte nicht gelesen werden."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Ungültiges Bildformat."));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxSize || height > maxSize) {
            if (width >= height) {
              height = Math.round((height * maxSize) / width);
              width = maxSize;
            } else {
              width = Math.round((width * maxSize) / height);
              height = maxSize;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          canvas.toBlob(
            (blob) => resolve({ dataUrl, blob }),
            "image/jpeg",
            quality
          );
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ============================================================
     Local Storage Persistence
     ============================================================ */

  function loadLocalDates() {
    const raw = localStorage.getItem(STORAGE_DATES);
    if (!raw) {
      localStorage.setItem(STORAGE_DATES, JSON.stringify(STARTER_DATES));
      return structuredClone(STARTER_DATES);
    }
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveLocalDates() {
    try {
      localStorage.setItem(STORAGE_DATES, JSON.stringify(state.dates));
    } catch {
      showToast("Lokaler Speicher voll — verbinde Supabase für unbegrenzte Fotos.");
    }
  }

  /* ============================================================
     Supabase Live-Sync Engine
     ============================================================ */

  function loadSupabaseConfigFromUrlOrStorage() {
    const params = new URLSearchParams(window.location.search);
    const urlParam = params.get("sb_url");
    const keyParam = params.get("sb_key");
    const partnerParam = params.get("partner");

    if (partnerParam && partnerParam.trim()) {
      state.partnerName = partnerParam.trim().slice(0, 24);
      localStorage.setItem(STORAGE_PARTNER, state.partnerName);
    }

    if (urlParam && keyParam) {
      const cfg = { url: urlParam.trim(), key: keyParam.trim() };
      localStorage.setItem(STORAGE_SB, JSON.stringify(cfg));
      // Clean sensitive query params from address bar
      const cleanUrl = window.location.origin + window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
      showToast("Supabase-Zugang aus Einladungslink übernommen!");
      return cfg;
    }

    const saved = localStorage.getItem(STORAGE_SB);
    if (saved === "disconnected") return null;
    if (!saved) {
      if (DEFAULT_SUPABASE_CONFIG && DEFAULT_SUPABASE_CONFIG.url && DEFAULT_SUPABASE_CONFIG.key) {
        return { ...DEFAULT_SUPABASE_CONFIG };
      }
      return null;
    }
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.url && parsed.key) return parsed;
    } catch {
      return null;
    }
    return null;
  }

  function setSyncStatus(status, message) {
    state.syncStatus = status;
    dom.openSyncBtn.dataset.status = status;

    if (status === "live") {
      dom.syncStatusLabel.textContent = "Live-Sync aktiv";
      dom.syncModalStatus.textContent = "Verbunden mit Supabase (Echtzeit aktiv)";
      dom.sbInviteBtn.hidden = false;
      dom.sbMigrateBtn.hidden = false;
      dom.sbDisconnectBtn.hidden = false;
    } else if (status === "error") {
      dom.syncStatusLabel.textContent = "Sync-Fehler";
      dom.syncModalStatus.textContent = message || "Verbindung fehlgeschlagen";
      dom.sbInviteBtn.hidden = true;
      dom.sbMigrateBtn.hidden = true;
      dom.sbDisconnectBtn.hidden = false;
    } else {
      dom.syncStatusLabel.textContent = "Lokal · Sync einrichten";
      dom.syncModalStatus.textContent = "Modus: Lokal im Browser gespeichert";
      dom.sbInviteBtn.hidden = true;
      dom.sbMigrateBtn.hidden = true;
      dom.sbDisconnectBtn.hidden = true;
    }
  }

  async function connectSupabase(url, key, silent = false) {
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      setSyncStatus("error", "Supabase SDK konnte nicht geladen werden.");
      return false;
    }

    try {
      if (state.realtimeChannel && state.supabase) {
        await state.supabase.removeChannel(state.realtimeChannel);
      }

      const client = window.supabase.createClient(url, key);
      const { data, error } = await client
        .from("dates")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        throw error;
      }

      state.supabase = client;
      state.sbConfig = { url, key };
      localStorage.setItem(STORAGE_SB, JSON.stringify(state.sbConfig));

      let rows = data || [];

      // Auto-migrate any custom local dates created before Live-Sync connected
      const migratedKey = "bianca_auto_migrated_v1";
      if (!localStorage.getItem(migratedKey)) {
        try {
          const rawLocal = localStorage.getItem(STORAGE_DATES);
          if (rawLocal) {
            const localItems = JSON.parse(rawLocal);
            const starterIds = new Set(STARTER_DATES.map((d) => d.id));
            const remoteIds = new Set(rows.map((d) => d.id));
            const customLocal = (Array.isArray(localItems) ? localItems : []).filter(
              (d) => d && d.id && !starterIds.has(d.id) && !remoteIds.has(d.id)
            );
            if (customLocal.length > 0) {
              const toUpsert = customLocal.map((d) => ({
                id: d.id,
                title: d.title,
                category: d.category || "Kulinarik",
                location: d.location || "",
                budget: d.budget || "€€",
                notes: d.notes || "",
                vote_bianca: Boolean(d.vote_bianca),
                vote_partner: Boolean(d.vote_partner),
                is_done: Boolean(d.is_done),
                done_date: d.done_date || null,
                rating: d.rating || null,
                photos: normalizePhotos(d.photos),
                created_by: d.created_by || "bianca"
              }));
              const { error: upErr } = await client
                .from("dates")
                .upsert(toUpsert, { onConflict: "id" });
              if (!upErr) {
                const refreshed = await client
                  .from("dates")
                  .select("*")
                  .order("created_at", { ascending: false });
                if (refreshed.data) rows = refreshed.data;
                showToast(`${customLocal.length} lokales Date automatisch synchronisiert!`);
              }
            }
          }
          localStorage.setItem(migratedKey, "1");
        } catch {
          // Ignore local parse errors
        }
      }

      state.dates = rows.map((row) => ({
        ...row,
        photos: normalizePhotos(row.photos)
      }));

      // Subscribe to Realtime Postgres changes
      state.realtimeChannel = client
        .channel("dates-live-sync")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "dates" },
          (payload) => handleRealtimeEvent(payload)
        )
        .subscribe();

      setSyncStatus("live");
      renderAll();

      if (!silent) {
        showToast("Live-Sync mit Supabase aktiv!");
      }
      return true;
    } catch (err) {
      console.error("Supabase connection error:", err);
      setSyncStatus("error", `Fehler: ${err.message || "Tabelle 'dates' fehlt?"}`);
      if (!silent) {
        showToast("Verbindung fehlgeschlagen — prüfe URL, Key & SQL-Skript.");
      }
      return false;
    }
  }

  function handleRealtimeEvent(payload) {
    const { eventType, new: newRow, old: oldRow } = payload;

    if (eventType === "INSERT" && newRow) {
      const normalized = { ...newRow, photos: normalizePhotos(newRow.photos) };
      const idx = state.dates.findIndex((d) => d.id === normalized.id);
      if (idx === -1) {
        state.dates.unshift(normalized);
      } else {
        state.dates[idx] = normalized;
      }
      renderAll();
    } else if (eventType === "UPDATE" && newRow) {
      const normalized = { ...newRow, photos: normalizePhotos(newRow.photos) };
      const idx = state.dates.findIndex((d) => d.id === normalized.id);
      if (idx !== -1) {
        state.dates[idx] = normalized;
      } else {
        state.dates.unshift(normalized);
      }
      renderAll();
      if (state.detailDateId === normalized.id && dom.detailModalBackdrop.classList.contains("open")) {
        openDetailModal(normalized.id);
      }
    } else if (eventType === "DELETE" && oldRow) {
      state.dates = state.dates.filter((d) => d.id !== oldRow.id);
      renderAll();
    }
  }

  async function disconnectSupabase() {
    if (state.realtimeChannel && state.supabase) {
      await state.supabase.removeChannel(state.realtimeChannel);
    }
    state.supabase = null;
    state.realtimeChannel = null;
    state.sbConfig = null;
    localStorage.setItem(STORAGE_SB, "disconnected");
    state.dates = loadLocalDates();
    setSyncStatus("local");
    renderAll();
    showToast("Supabase getrennt — lokaler Modus aktiv.");
  }

  async function uploadPhotoToSupabase(dateId, blob) {
    if (!state.supabase) return null;
    const fileName = `${dateId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error } = await state.supabase.storage
      .from("date-photos")
      .upload(fileName, blob, { contentType: "image/jpeg", upsert: false });

    if (error) {
      console.error("Storage upload error:", error);
      return null;
    }

    const { data } = state.supabase.storage.from("date-photos").getPublicUrl(fileName);
    return data && data.publicUrl ? data.publicUrl : null;
  }

  async function migrateLocalDatesToSupabase() {
    if (!state.supabase) return;
    const localDates = loadLocalDates();
    if (!localDates.length) {
      showToast("Keine lokalen Dates zum Hochladen gefunden.");
      return;
    }

    const rows = localDates.map((d) => ({
      id: d.id,
      title: d.title,
      category: d.category || "Kulinarik",
      location: d.location || "",
      budget: d.budget || "€€",
      notes: d.notes || "",
      vote_bianca: Boolean(d.vote_bianca),
      vote_partner: Boolean(d.vote_partner),
      is_done: Boolean(d.is_done),
      done_date: d.done_date || null,
      rating: d.rating || null,
      photos: normalizePhotos(d.photos),
      created_by: d.created_by || "bianca"
    }));

    const { error } = await state.supabase.from("dates").upsert(rows, { onConflict: "id" });
    if (error) {
      showToast(`Upload fehlgeschlagen: ${error.message}`);
      return;
    }

    const { data } = await state.supabase
      .from("dates")
      .select("*")
      .order("created_at", { ascending: false });

    if (data) {
      state.dates = data.map((r) => ({ ...r, photos: normalizePhotos(r.photos) }));
      renderAll();
    }
    showToast(`${rows.length} lokale Dates zu Supabase synchronisiert!`);
  }

  /* ============================================================
     CRUD Operations (Supabase + Local Fallback)
     ============================================================ */

  async function saveDateItem(record, isEdit) {
    if (isEdit) {
      const idx = state.dates.findIndex((d) => d.id === record.id);
      if (idx !== -1) state.dates[idx] = { ...state.dates[idx], ...record };
    } else {
      state.dates.unshift(record);
    }

    renderAll();

    if (state.supabase) {
      const payload = {
        id: record.id,
        title: record.title,
        category: record.category,
        location: record.location,
        budget: record.budget,
        notes: record.notes,
        vote_bianca: record.vote_bianca,
        vote_partner: record.vote_partner,
        is_done: record.is_done,
        done_date: record.done_date || null,
        rating: record.rating || null,
        photos: record.photos || [],
        created_by: record.created_by || state.activeUser
      };

      const op = isEdit
        ? state.supabase.from("dates").update(payload).eq("id", record.id)
        : state.supabase.from("dates").insert(payload);

      const { error } = await op;
      if (error) {
        showToast(`Speicherfehler: ${error.message}`);
        return;
      }
    } else {
      saveLocalDates();
    }
  }

  async function patchDateItem(id, patch) {
    const idx = state.dates.findIndex((d) => d.id === id);
    if (idx === -1) return;
    state.dates[idx] = { ...state.dates[idx], ...patch };
    renderAll();

    if (state.supabase) {
      const { error } = await state.supabase.from("dates").update(patch).eq("id", id);
      if (error) {
        showToast(`Sync-Fehler: ${error.message}`);
      }
    } else {
      saveLocalDates();
    }
  }

  async function deleteDateItem(id) {
    state.dates = state.dates.filter((d) => d.id !== id);
    renderAll();

    if (state.supabase) {
      const { error } = await state.supabase.from("dates").delete().eq("id", id);
      if (error) {
        showToast(`Löschfehler: ${error.message}`);
        return;
      }
    } else {
      saveLocalDates();
    }
    showToast("Date gelöscht.");
  }

  /* ============================================================
     Rendering
     ============================================================ */

  function renderUserSwitcher() {
    dom.switchPartner.textContent = state.partnerName;
    dom.switchBianca.classList.toggle("active", state.activeUser === "bianca");
    dom.switchPartner.classList.toggle("active", state.activeUser === "partner");
  }

  function renderCategoryChips() {
    dom.categoryChips.innerHTML = CATEGORIES.map(
      (cat) => `
        <button type="button" class="chip ${state.filterCategory === cat ? "active" : ""}" data-category="${escapeHtml(cat)}">
          ${escapeHtml(cat)}
        </button>
      `
    ).join("");
  }

  function getFilteredDates() {
    const q = state.searchQuery.trim().toLowerCase();

    return state.dates.filter((d) => {
      const isMatch = Boolean(d.vote_bianca && d.vote_partner);

      if (state.filterTab === "match" && !(isMatch && !d.is_done)) return false;
      if (state.filterTab === "open" && d.is_done) return false;
      if (state.filterTab === "done" && !d.is_done) return false;

      if (state.filterCategory !== "Alle" && d.category !== state.filterCategory) {
        return false;
      }

      if (q) {
        const hay = `${d.title} ${d.location || ""} ${d.notes || ""} ${d.category || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }

  function renderStats() {
    const total = state.dates.length;
    const matches = state.dates.filter((d) => d.vote_bianca && d.vote_partner && !d.is_done).length;
    const open = state.dates.filter((d) => !d.is_done).length;
    const done = state.dates.filter((d) => d.is_done).length;

    dom.statTotal.textContent = total;
    dom.statMatches.textContent = matches;
    dom.statDone.textContent = done;

    dom.countAll.textContent = total;
    dom.countMatch.textContent = matches;
    dom.countOpen.textContent = open;
    dom.countDone.textContent = done;
  }

  function starSvg(filled) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
  }

  function heartSvg(filled) {
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
  }

  function renderDatesGrid() {
    const items = getFilteredDates();

    if (!items.length) {
      dom.datesGrid.innerHTML = `
        <div class="empty-state">
          <h3>Hier ist noch Platz für neue Ideen</h3>
          <p>Keine Dates passen gerade zum Filter — füg einfach eine neue Idee hinzu!</p>
          <button type="button" class="btn btn-primary" id="empty-add-btn">+ Neues Date hinzufügen</button>
        </div>
      `;
      const btn = $("#empty-add-btn");
      if (btn) btn.addEventListener("click", () => openDateModal());
      return;
    }

    dom.datesGrid.innerHTML = items
      .map((d) => {
        const isMatch = Boolean(d.vote_bianca && d.vote_partner);
        const photos = normalizePhotos(d.photos);
        const coverPhoto = photos[0];
        const rating = Number(d.rating) || 0;

        const starsHtml = [1, 2, 3, 4, 5]
          .map(
            (n) => `
              <button
                type="button"
                class="star-btn ${n <= rating ? "filled" : ""}"
                data-action="rate"
                data-id="${escapeHtml(d.id)}"
                data-stars="${n}"
                title="${n} von 5 Sternen"
                aria-label="${n} Sterne vergeben"
              >${starSvg(n <= rating)}</button>
            `
          )
          .join("");

        return `
          <article class="date-card ${isMatch && !d.is_done ? "is-match" : ""} ${d.is_done ? "is-done" : ""}" data-card-id="${escapeHtml(d.id)}">
            ${
              coverPhoto
                ? `
                  <div class="card-cover" data-action="detail" data-id="${escapeHtml(d.id)}">
                    <img src="${escapeHtml(coverPhoto)}" alt="${escapeHtml(d.title)}" loading="lazy" />
                    ${
                      photos.length > 1
                        ? `<span class="photo-count-badge">${photos.length} Fotos</span>`
                        : ""
                    }
                  </div>
                `
                : ""
            }
            <div class="card-body">
              <div class="card-meta-top">
                <div class="card-tags">
                  <span class="tag">${escapeHtml(d.category || "Date")}</span>
                  <span class="tag">${escapeHtml(d.budget || "€€")}</span>
                  ${
                    d.is_done
                      ? `<span class="tag tag-done">✓ Erlebt${d.done_date ? " · " + escapeHtml(formatDateDE(d.done_date)) : ""}</span>`
                      : isMatch
                      ? `<span class="tag tag-match">★ Beide dafür</span>`
                      : ""
                  }
                </div>
              </div>

              <h2 class="card-title" data-action="detail" data-id="${escapeHtml(d.id)}">${escapeHtml(d.title)}</h2>

              ${
                d.location
                  ? `
                    <div class="card-location">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                      </svg>
                      <span>${escapeHtml(d.location)}</span>
                    </div>
                  `
                  : ""
              }

              ${d.notes ? `<p class="card-notes">${escapeHtml(d.notes)}</p>` : ""}

              <div class="vote-row">
                <button
                  type="button"
                  class="vote-btn ${d.vote_bianca ? "voted" : ""} ${isMatch ? "both-match" : ""}"
                  data-action="vote"
                  data-who="bianca"
                  data-id="${escapeHtml(d.id)}"
                  aria-pressed="${Boolean(d.vote_bianca)}"
                >
                  ${heartSvg(d.vote_bianca)}
                  <span>Bianca</span>
                </button>
                <button
                  type="button"
                  class="vote-btn ${d.vote_partner ? "voted" : ""} ${isMatch ? "both-match" : ""}"
                  data-action="vote"
                  data-who="partner"
                  data-id="${escapeHtml(d.id)}"
                  aria-pressed="${Boolean(d.vote_partner)}"
                >
                  ${heartSvg(d.vote_partner)}
                  <span>${escapeHtml(state.partnerName)}</span>
                </button>
              </div>

              <div class="card-footer">
                <div class="star-rating" role="group" aria-label="Sternebewertung">
                  ${starsHtml}
                </div>
                <div class="card-quick-actions">
                  <button
                    type="button"
                    class="icon-btn ${d.is_done ? "done-active" : ""}"
                    data-action="toggle-done"
                    data-id="${escapeHtml(d.id)}"
                    title="${d.is_done ? "Wieder auf Offen setzen" : "Als erlebt markieren"}"
                    aria-label="${d.is_done ? "Als offen markieren" : "Als erlebt markieren"}"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  </button>
                  <button
                    type="button"
                    class="icon-btn"
                    data-action="edit"
                    data-id="${escapeHtml(d.id)}"
                    title="Bearbeiten & Fotos hinzufügen"
                    aria-label="Date bearbeiten"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                  </button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderAll() {
    renderUserSwitcher();
    renderStats();
    renderCategoryChips();
    renderDatesGrid();
  }

  /* ============================================================
     Modal Helpers
     ============================================================ */

  function openModal(backdrop) {
    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeModal(backdrop) {
    backdrop.classList.remove("open");
    if (!$$(".modal-backdrop.open").length) {
      document.body.style.overflow = "";
    }
  }

  /* ============================================================
     Add / Edit Date Modal
     ============================================================ */

  function renderModalStars() {
    const val = Number(state.modalRating) || 0;
    dom.modalStarRating.innerHTML = [1, 2, 3, 4, 5]
      .map(
        (n) => `
          <button type="button" class="star-btn ${n <= val ? "filled" : ""}" data-modal-star="${n}" aria-label="${n} Sterne">
            ${starSvg(n <= val)}
          </button>
        `
      )
      .join("");
  }

  function renderModalPhotos() {
    if (!state.modalPhotos.length) {
      dom.modalPhotoThumbs.innerHTML = "";
      return;
    }
    dom.modalPhotoThumbs.innerHTML = state.modalPhotos
      .map(
        (p, index) => `
          <div class="photo-thumb">
            <img src="${escapeHtml(p.url)}" alt="Date-Foto Vorschau" data-lightbox-src="${escapeHtml(p.url)}" />
            <button type="button" class="photo-remove" data-remove-photo="${index}" aria-label="Foto entfernen">×</button>
          </div>
        `
      )
      .join("");
  }

  function openDateModal(dateId = null) {
    const existing = dateId ? state.dates.find((d) => d.id === dateId) : null;

    if (existing) {
      dom.dateModalTitle.textContent = "Date bearbeiten";
      dom.dateId.value = existing.id;
      dom.dateTitle.value = existing.title || "";
      dom.dateCategory.value = existing.category || "Kulinarik";
      dom.dateBudget.value = existing.budget || "€€";
      dom.dateLocation.value = existing.location || "";
      dom.dateNotes.value = existing.notes || "";
      dom.dateDone.checked = Boolean(existing.is_done);
      dom.doneFields.hidden = !existing.is_done;
      dom.dateDoneDate.value = existing.done_date || new Date().toISOString().slice(0, 10);
      state.modalRating = existing.rating || null;
      state.modalPhotos = normalizePhotos(existing.photos).map((url) => ({ url }));
      dom.deleteDateBtn.hidden = false;
    } else {
      dom.dateModalTitle.textContent = "Neues Date hinzufügen";
      dom.dateForm.reset();
      dom.dateId.value = "";
      dom.dateBudget.value = "€€";
      dom.doneFields.hidden = true;
      dom.dateDoneDate.value = new Date().toISOString().slice(0, 10);
      state.modalRating = null;
      state.modalPhotos = [];
      dom.deleteDateBtn.hidden = true;
    }

    renderModalStars();
    renderModalPhotos();
    openModal(dom.dateModalBackdrop);
    setTimeout(() => dom.dateTitle.focus(), 120);
  }

  async function handlePhotoFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;

    for (const file of files) {
      try {
        const { dataUrl, blob } = await compressImage(file);
        state.modalPhotos.push({ url: dataUrl, pendingBlob: blob });
      } catch (err) {
        showToast(err.message || "Foto konnte nicht verarbeitet werden.");
      }
    }
    renderModalPhotos();
  }

  async function handleDateFormSubmit(e) {
    e.preventDefault();
    const title = dom.dateTitle.value.trim();
    if (!title) return;

    const isEdit = Boolean(dom.dateId.value);
    const id = isEdit ? dom.dateId.value : generateUUID();
    const existing = isEdit ? state.dates.find((d) => d.id === id) : null;

    dom.saveDateBtn.disabled = true;
    dom.saveDateBtn.textContent = "Speichert…";

    // Upload any newly added photos to Supabase Storage if connected
    const finalPhotoUrls = [];
    for (const item of state.modalPhotos) {
      if (item.pendingBlob && state.supabase) {
        const uploadedUrl = await uploadPhotoToSupabase(id, item.pendingBlob);
        if (uploadedUrl) {
          finalPhotoUrls.push(uploadedUrl);
        } else {
          finalPhotoUrls.push(item.url);
          showToast("Foto lokal eingebettet (prüfe Supabase Storage-Bucket).");
        }
      } else {
        finalPhotoUrls.push(item.url);
      }
    }

    const isDone = dom.dateDone.checked;
    const record = {
      id,
      title,
      category: dom.dateCategory.value,
      budget: dom.dateBudget.value,
      location: dom.dateLocation.value.trim(),
      notes: dom.dateNotes.value.trim(),
      is_done: isDone,
      done_date: isDone ? dom.dateDoneDate.value || new Date().toISOString().slice(0, 10) : null,
      rating: state.modalRating,
      photos: finalPhotoUrls,
      vote_bianca: existing ? Boolean(existing.vote_bianca) : state.activeUser === "bianca",
      vote_partner: existing ? Boolean(existing.vote_partner) : state.activeUser === "partner",
      created_by: existing ? existing.created_by : state.activeUser,
      created_at: existing ? existing.created_at : new Date().toISOString()
    };

    await saveDateItem(record, isEdit);

    dom.saveDateBtn.disabled = false;
    dom.saveDateBtn.textContent = "Speichern";
    closeModal(dom.dateModalBackdrop);
    showToast(isEdit ? "Date aktualisiert." : "Neues Date hinzugefügt!");
  }

  /* ============================================================
     Detail Modal
     ============================================================ */

  function openDetailModal(dateId) {
    const d = state.dates.find((item) => item.id === dateId);
    if (!d) return;
    state.detailDateId = d.id;

    const isMatch = Boolean(d.vote_bianca && d.vote_partner);
    const photos = normalizePhotos(d.photos);
    const rating = Number(d.rating) || 0;

    dom.detailTitle.textContent = d.title;
    dom.detailBody.innerHTML = `
      <div class="card-tags">
        <span class="tag">${escapeHtml(d.category || "Date")}</span>
        <span class="tag">${escapeHtml(d.budget || "€€")}</span>
        ${d.is_done ? `<span class="tag tag-done">✓ Erlebt${d.done_date ? " · " + escapeHtml(formatDateDE(d.done_date)) : ""}</span>` : ""}
        ${isMatch && !d.is_done ? `<span class="tag tag-match">★ Beide dafür</span>` : ""}
      </div>

      ${d.location ? `<div class="card-location" style="margin-top: 0;"><strong>Ort:</strong> ${escapeHtml(d.location)}</div>` : ""}

      ${d.notes ? `<p style="margin: 0; color: var(--ink-secondary); white-space: pre-line;">${escapeHtml(d.notes)}</p>` : `<p style="margin: 0; color: var(--ink-muted);">Noch keine Notizen hinterlegt.</p>`}

      <div style="display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.75rem 0.9rem; background: var(--surface-warm); border: 1px solid var(--border); border-radius: var(--radius-sm);">
        <span style="font-size: 0.84rem; font-weight: 600; color: var(--ink-secondary);">Sternebewertung</span>
        <div class="star-rating">
          ${[1, 2, 3, 4, 5]
            .map(
              (n) => `<span class="star-btn ${n <= rating ? "filled" : ""}" style="pointer-events: none;">${starSvg(n <= rating)}</span>`
            )
            .join("")}
        </div>
      </div>

      ${
        photos.length
          ? `
            <div>
              <div class="form-label" style="margin-bottom: 0.5rem;">Fotos (${photos.length})</div>
              <div class="detail-gallery">
                ${photos
                  .map(
                    (url) => `
                      <div class="detail-photo">
                        <img src="${escapeHtml(url)}" alt="${escapeHtml(d.title)}" data-lightbox-src="${escapeHtml(url)}" />
                      </div>
                    `
                  )
                  .join("")}
              </div>
            </div>
          `
          : ""
      }
    `;

    openModal(dom.detailModalBackdrop);
  }

  /* ============================================================
     Zufalls-Date Roulette
     ============================================================ */

  function getRouletteCandidates() {
    const cat = dom.rouletteCategory.value;
    return state.dates.filter((d) => {
      if (d.is_done) return false;
      if (state.rouletteMode === "match" && !(d.vote_bianca && d.vote_partner)) return false;
      if (cat !== "all" && d.category !== cat) return false;
      return true;
    });
  }

  function spinRoulette() {
    if (state.rouletteSpinning) return;
    const candidates = getRouletteCandidates();

    if (!candidates.length) {
      dom.rouletteStage.classList.remove("spinning", "winner");
      dom.rouletteResultTitle.textContent = "Keine passenden Dates gefunden";
      dom.rouletteResultMeta.textContent = "Ändere den Filter oder füge eine neue Date-Idee hinzu.";
      dom.rouletteResultNotes.hidden = true;
      dom.rouletteOpenDetailBtn.hidden = true;
      return;
    }

    state.rouletteSpinning = true;
    state.rouletteWinnerId = null;
    dom.rouletteOpenDetailBtn.hidden = true;
    dom.rouletteSpinBtn.disabled = true;
    dom.rouletteStage.classList.remove("winner");
    dom.rouletteStage.classList.add("spinning");
    dom.rouletteStage.querySelector(".roulette-kicker").textContent = "Mische eure Ideen…";
    dom.rouletteResultNotes.hidden = true;

    const winner = candidates[Math.floor(Math.random() * candidates.length)];
    let step = 0;
    const totalSteps = Math.min(18, Math.max(10, candidates.length * 3));

    function tick() {
      const sample = candidates[step % candidates.length];
      dom.rouletteResultTitle.textContent = sample.title;
      dom.rouletteResultMeta.textContent = `${sample.category} · ${sample.budget}${sample.location ? " · " + sample.location : ""}`;
      step++;

      if (step < totalSteps) {
        const delay = 55 + step * 14;
        setTimeout(tick, delay);
      } else {
        state.rouletteSpinning = false;
        state.rouletteWinnerId = winner.id;
        dom.rouletteSpinBtn.disabled = false;
        dom.rouletteStage.classList.remove("spinning");
        dom.rouletteStage.classList.add("winner");
        dom.rouletteStage.querySelector(".roulette-kicker").textContent =
          winner.vote_bianca && winner.vote_partner ? "Euer Match-Date steht fest!" : "Euer Zufalls-Date:";
        dom.rouletteResultTitle.textContent = winner.title;
        dom.rouletteResultMeta.textContent = `${winner.category} · ${winner.budget}${winner.location ? " · " + winner.location : ""}`;
        if (winner.notes) {
          dom.rouletteResultNotes.textContent = winner.notes;
          dom.rouletteResultNotes.hidden = false;
        }
        dom.rouletteOpenDetailBtn.hidden = false;
        dom.rouletteSpinBtn.textContent = "Nochmal drehen";
      }
    }

    tick();
  }

  /* ============================================================
     Event Bindings
     ============================================================ */

  function bindEvents() {
    // Active User Switcher
    dom.switchBianca.addEventListener("click", () => {
      state.activeUser = "bianca";
      localStorage.setItem(STORAGE_ACTIVE_USER, "bianca");
      renderUserSwitcher();
      showToast("Aktiv als Bianca");
    });

    dom.switchPartner.addEventListener("click", () => {
      state.activeUser = "partner";
      localStorage.setItem(STORAGE_ACTIVE_USER, "partner");
      renderUserSwitcher();
      showToast(`Aktiv als ${state.partnerName}`);
    });

    dom.editPartnerNameBtn.addEventListener("click", () => {
      const next = window.prompt("Wie soll dein Name neben Bianca angezeigt werden?", state.partnerName);
      if (next && next.trim()) {
        state.partnerName = next.trim().slice(0, 24);
        localStorage.setItem(STORAGE_PARTNER, state.partnerName);
        renderAll();
        showToast(`Name geändert zu „${state.partnerName}“`);
      }
    });

    // Status Filter Tabs
    $$(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        $$(".tab-btn").forEach((b) => {
          b.classList.remove("active");
          b.setAttribute("aria-selected", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-selected", "true");
        state.filterTab = btn.dataset.filter;
        renderDatesGrid();
      });
    });

    // Category Chips
    dom.categoryChips.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-category]");
      if (!chip) return;
      state.filterCategory = chip.dataset.category;
      renderCategoryChips();
      renderDatesGrid();
    });

    // Search
    dom.searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderDatesGrid();
    });

    // Grid Card Actions (Delegated)
    dom.datesGrid.addEventListener("click", async (e) => {
      const target = e.target.closest("[data-action]");
      if (!target) return;
      const action = target.dataset.action;
      const id = target.dataset.id;
      const item = state.dates.find((d) => d.id === id);
      if (!item) return;

      if (action === "vote") {
        const who = target.dataset.who;
        const field = who === "bianca" ? "vote_bianca" : "vote_partner";
        const nextVal = !item[field];
        const otherVal = who === "bianca" ? item.vote_partner : item.vote_bianca;
        target.classList.add("vote-pop");
        await patchDateItem(id, { [field]: nextVal });
        if (nextVal && otherVal) {
          showToast(`Beide dafür! „${item.title}“ ist ein Match`);
        }
      } else if (action === "rate") {
        const stars = Number(target.dataset.stars);
        const nextRating = item.rating === stars ? null : stars;
        await patchDateItem(id, { rating: nextRating });
      } else if (action === "toggle-done") {
        const nextDone = !item.is_done;
        await patchDateItem(id, {
          is_done: nextDone,
          done_date: nextDone ? item.done_date || new Date().toISOString().slice(0, 10) : null
        });
        showToast(nextDone ? "Als erlebt markiert!" : "Wieder als offen markiert.");
      } else if (action === "edit") {
        openDateModal(id);
      } else if (action === "detail") {
        openDetailModal(id);
      }
    });

    // Hero Buttons
    dom.openAddBtn.addEventListener("click", () => openDateModal());
    dom.openRouletteBtn.addEventListener("click", () => {
      dom.rouletteSpinBtn.textContent = "Drehen";
      openModal(dom.rouletteModalBackdrop);
    });

    // Date Modal Controls
    dom.dateDone.addEventListener("change", () => {
      dom.doneFields.hidden = !dom.dateDone.checked;
    });

    dom.modalStarRating.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-modal-star]");
      if (!btn) return;
      const stars = Number(btn.dataset.modalStar);
      state.modalRating = state.modalRating === stars ? null : stars;
      renderModalStars();
    });

    dom.photoDropzone.addEventListener("click", () => dom.photoInput.click());
    dom.photoDropzone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        dom.photoInput.click();
      }
    });
    dom.photoDropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dom.photoDropzone.classList.add("dragover");
    });
    dom.photoDropzone.addEventListener("dragleave", () => {
      dom.photoDropzone.classList.remove("dragover");
    });
    dom.photoDropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dom.photoDropzone.classList.remove("dragover");
      handlePhotoFiles(e.dataTransfer.files);
    });
    dom.photoInput.addEventListener("change", (e) => {
      handlePhotoFiles(e.target.files);
      dom.photoInput.value = "";
    });

    dom.modalPhotoThumbs.addEventListener("click", (e) => {
      const removeBtn = e.target.closest("[data-remove-photo]");
      if (removeBtn) {
        const idx = Number(removeBtn.dataset.removePhoto);
        state.modalPhotos.splice(idx, 1);
        renderModalPhotos();
        return;
      }
      const img = e.target.closest("[data-lightbox-src]");
      if (img) openLightbox(img.dataset.lightboxSrc);
    });

    dom.dateForm.addEventListener("submit", handleDateFormSubmit);

    dom.deleteDateBtn.addEventListener("click", async () => {
      const id = dom.dateId.value;
      if (!id) return;
      if (!window.confirm("Dieses Date wirklich löschen?")) return;
      closeModal(dom.dateModalBackdrop);
      await deleteDateItem(id);
    });

    // Detail Modal
    dom.detailBody.addEventListener("click", (e) => {
      const img = e.target.closest("[data-lightbox-src]");
      if (img) openLightbox(img.dataset.lightboxSrc);
    });

    dom.detailEditBtn.addEventListener("click", () => {
      const id = state.detailDateId;
      closeModal(dom.detailModalBackdrop);
      if (id) openDateModal(id);
    });

    // Roulette Controls
    $$("[data-roulette-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $$("[data-roulette-mode]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.rouletteMode = btn.dataset.rouletteMode;
      });
    });

    dom.rouletteSpinBtn.addEventListener("click", spinRoulette);
    dom.rouletteOpenDetailBtn.addEventListener("click", () => {
      if (!state.rouletteWinnerId) return;
      closeModal(dom.rouletteModalBackdrop);
      openDetailModal(state.rouletteWinnerId);
    });

    // Supabase Sync Modal
    dom.openSyncBtn.addEventListener("click", () => {
      if (state.sbConfig) {
        dom.sbUrlInput.value = state.sbConfig.url;
        dom.sbKeyInput.value = state.sbConfig.key;
      }
      openModal(dom.syncModalBackdrop);
    });

    dom.sbConnectBtn.addEventListener("click", async () => {
      const url = dom.sbUrlInput.value.trim().replace(/\/+$/, "");
      const key = dom.sbKeyInput.value.trim();
      if (!url || !key) {
        showToast("Bitte Supabase URL und Anon Key eingeben.");
        return;
      }
      dom.sbConnectBtn.disabled = true;
      dom.sbConnectBtn.textContent = "Verbinde…";
      await connectSupabase(url, key, false);
      dom.sbConnectBtn.disabled = false;
      dom.sbConnectBtn.textContent = "Verbinden & Live-Sync starten";
    });

    dom.sbInviteBtn.addEventListener("click", async () => {
      if (!state.sbConfig) return;
      const invite = new URL(window.location.origin + window.location.pathname);
      const isDefault =
        DEFAULT_SUPABASE_CONFIG &&
        state.sbConfig.url === DEFAULT_SUPABASE_CONFIG.url &&
        state.sbConfig.key === DEFAULT_SUPABASE_CONFIG.key;
      if (!isDefault) {
        invite.searchParams.set("sb_url", state.sbConfig.url);
        invite.searchParams.set("sb_key", state.sbConfig.key);
      }
      if (state.partnerName && state.partnerName !== "Ich") {
        invite.searchParams.set("partner", state.partnerName);
      }
      try {
        await navigator.clipboard.writeText(invite.toString());
        showToast("Link kopiert — einfach an Bianca schicken!");
      } catch {
        window.prompt("Link kopieren:", invite.toString());
      }
    });

    dom.sbMigrateBtn.addEventListener("click", migrateLocalDatesToSupabase);
    dom.sbDisconnectBtn.addEventListener("click", disconnectSupabase);

    dom.copySqlBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(SUPABASE_SQL);
        showToast("SQL-Skript kopiert!");
      } catch {
        showToast("Bitte SQL-Text manuell markieren und kopieren.");
      }
    });

    // Close Modals (buttons, backdrop click, Escape)
    $$("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const backdrop = document.getElementById(btn.dataset.closeModal);
        if (backdrop) closeModal(backdrop);
      });
    });

    $$(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });

    // Lightbox
    dom.lightboxClose.addEventListener("click", closeLightbox);
    dom.lightbox.addEventListener("click", (e) => {
      if (e.target === dom.lightbox) closeLightbox();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (dom.lightbox.classList.contains("open")) {
          closeLightbox();
          return;
        }
        $$(".modal-backdrop.open").forEach((m) => closeModal(m));
      }
    });
  }

  function openLightbox(src) {
    dom.lightboxImg.src = src;
    dom.lightbox.classList.add("open");
  }

  function closeLightbox() {
    dom.lightbox.classList.remove("open");
    dom.lightboxImg.src = "";
  }

  /* ============================================================
     Boot
     ============================================================ */

  async function init() {
    dom.sqlPreview.textContent = SUPABASE_SQL;
    bindEvents();

    const sbCfg = loadSupabaseConfigFromUrlOrStorage();
    if (sbCfg) {
      dom.sbUrlInput.value = sbCfg.url;
      dom.sbKeyInput.value = sbCfg.key;
      const ok = await connectSupabase(sbCfg.url, sbCfg.key, true);
      if (!ok) {
        state.dates = loadLocalDates();
        renderAll();
      }
    } else {
      state.dates = loadLocalDates();
      setSyncStatus("local");
      renderAll();
    }
  }

  init();
})();
