// BizBot AI - Core Application Logic

// Mock initial data to populate the app on first load
const INITIAL_CLIENTS = [
  {
    id: "client-1",
    name: "BarberShop Elite",
    type: "Berber",
    hours: "E hënë - E shtunë 09:00 - 20:00",
    location: "Rruga Bilal Golemi, Blloku, Tiranë",
    services: [
      { name: "Qethje", price: "500", duration: "30" },
      { name: "Qethje + Mjekër", price: "800", duration: "45" },
      { name: "Rregullim Mjekre", price: "400", duration: "20" },
      { name: "Larje & Styling", price: "300", duration: "15" }
    ],
    hasIntegration: false,
    webhookUrl: "",
    waPhoneId: "1029483829381",
    waToken: "",
    openAiKey: ""
  },
  {
    id: "client-2",
    name: "Klinika Dentare Dr. Denti",
    type: "Klinikë",
    hours: "E hënë - E premte 08:30 - 17:30",
    location: "Bulevardi Bajram Curri, përballë ETC, Tiranë",
    services: [
      { name: "Kontroll Stomatologjik", price: "1500", duration: "20" },
      { name: "Pastrim Gurëzash", price: "3000", duration: "30" },
      { name: "Mbushje Dhëmbi", price: "4500", duration: "45" },
      { name: "Zbardhje Dhëmbësh", price: "15000", duration: "60" }
    ],
    hasIntegration: true,
    webhookUrl: "https://hook.us1.make.com/mock-webhook-dentist-998",
    waPhoneId: "1058294829382",
    waToken: "",
    openAiKey: ""
  }
];

const INITIAL_LEADS = [
  {
    id: "lead-1",
    clientId: "client-1",
    clientName: "BarberShop Elite",
    customerName: "Arbër Hoxha",
    customerPhone: "+355691234567",
    serviceName: "Qethje + Mjekër",
    dateTime: "Të hënën në 11:00",
    isAutomated: false,
    status: "Pending"
  },
  {
    id: "lead-2",
    clientId: "client-2",
    clientName: "Klinika Dentare Dr. Denti",
    customerName: "Elona Gjoni",
    customerPhone: "+355689876543",
    serviceName: "Pastrim Gurëzash",
    dateTime: "Të mërkurën në ora 15:30",
    isAutomated: true,
    status: "Confirmed"
  }
];

// App State Management
let state = {
  clients: [],
  activeClientId: null,
  leads: [],
  currentTab: "clients",
  userRole: "super-admin", // Active dashboard permissions (super-admin vs biz-admin)
  // Simulator State Machine
  simState: {
    step: "idle", // idle, awaiting_service, awaiting_datetime, awaiting_name, awaiting_phone
    bookingData: {
      service: "",
      dateTime: "",
      name: "",
      phone: ""
    }
  }
};

// DOM Elements cache
const els = {
  navItems: document.querySelectorAll('.nav-item'),
  tabPanels: document.querySelectorAll('.tab-panel'),
  pageTitle: document.getElementById('pageTitle'),
  
  // Role Selector dropdown
  roleSelector: document.getElementById('roleSelector'),
  
  // Clients Tab
  clientsGrid: document.getElementById('clientsGrid'),
  clientsEmptyState: document.getElementById('clientsEmptyState'),
  newClientBtn: document.getElementById('newClientBtn'),
  emptyStateCreateBtn: document.getElementById('emptyStateCreateBtn'),
  activeClientLabel: document.getElementById('activeClientLabel'),
  
  // Stats
  statTotalClients: document.getElementById('statTotalClients'),
  statTotalServices: document.getElementById('statTotalServices'),
  statTotalBookings: document.getElementById('statTotalBookings'),
  statConversion: document.getElementById('statConversion'),
  
  // Configurator Tab
  noActiveClientAlert: document.getElementById('noActiveClientAlert'),
  configuratorContent: document.getElementById('configuratorContent'),
  botConfigForm: document.getElementById('botConfigForm'),
  bizName: document.getElementById('bizName'),
  bizType: document.getElementById('bizType'),
  bizHours: document.getElementById('bizHours'),
  bizLocation: document.getElementById('bizLocation'),
  servicesList: document.getElementById('servicesList'),
  addServiceRowBtn: document.getElementById('addServiceRowBtn'),
  hasIntegration: document.getElementById('hasIntegration'),
  webhookGroup: document.getElementById('webhookGroup'),
  webhookUrl: document.getElementById('webhookUrl'),
  manualBookingNotice: document.getElementById('manualBookingNotice'),
  
  // WhatsApp Cloud API Live configurations
  waPhoneId: document.getElementById('waPhoneId'),
  waToken: document.getElementById('waToken'),
  openAiKey: document.getElementById('openAiKey'),
  
  // Prompt Tab
  generatedPromptText: document.getElementById('generatedPromptText'),
  copyPromptBtn: document.getElementById('copyPromptBtn'),
  downloadConfigJsonBtn: document.getElementById('downloadConfigJsonBtn'),
  
  // Simulator Tab
  simSidebarClientName: document.getElementById('simSidebarClientName'),
  simHeaderClientName: document.getElementById('simHeaderClientName'),
  simMessageStream: document.getElementById('simMessageStream'),
  simInputForm: document.getElementById('simInputForm'),
  simInputText: document.getElementById('simInputText'),
  resetChatBtn: document.getElementById('resetChatBtn'),
  simUserChatName: document.getElementById('simUserChatName'),
  simChatLastMsg: document.getElementById('simChatLastMsg'),
  simChatLastTime: document.getElementById('simChatLastTime'),
  
  // Reservations Tab
  leadsTableBody: document.getElementById('leadsTableBody'),
  clearLeadsBtn: document.getElementById('clearLeadsBtn'),
  exportExcelBtn: document.getElementById('exportExcelBtn'),
  
  // Modals
  createClientModal: document.getElementById('createClientModal'),
  createClientForm: document.getElementById('createClientForm'),
  newClientName: document.getElementById('newClientName'),
  newClientType: document.getElementById('newClientType'),
  cancelCreateBtn: document.getElementById('cancelCreateBtn')
};

// Initialize Application
function init() {
  loadData();
  setupEventListeners();
  switchTab("clients");
  renderClients();
  renderLeads();
  updateStats();
}

// Load configurations from Local Storage or default to initial mock data
function loadData() {
  const localClients = localStorage.getItem('bizbot_clients');
  const localLeads = localStorage.getItem('bizbot_leads');
  const localActiveId = localStorage.getItem('bizbot_active_id');

  state.clients = localClients ? JSON.parse(localClients) : INITIAL_CLIENTS;
  state.leads = localLeads ? JSON.parse(localLeads) : INITIAL_LEADS;
  
  if (localActiveId && state.clients.some(c => c.id === localActiveId)) {
    state.activeClientId = localActiveId;
  } else if (state.clients.length > 0) {
    state.activeClientId = state.clients[0].id;
  } else {
    state.activeClientId = null;
  }
  
  saveData();
  updateActiveClientLabel();
}

// Persist state to local storage
function saveData() {
  localStorage.setItem('bizbot_clients', JSON.stringify(state.clients));
  localStorage.setItem('bizbot_leads', JSON.stringify(state.leads));
  if (state.activeClientId) {
    localStorage.setItem('bizbot_active_id', state.activeClientId);
  } else {
    localStorage.removeItem('bizbot_active_id');
  }
  
  // Sync configurations with the Node.js server webhook registry
  syncWithWebhookServer(state.clients);
}

// Update Active Client visual badge in Sidebar
function updateActiveClientLabel() {
  const activeClient = state.clients.find(c => c.id === state.activeClientId);
  if (activeClient) {
    els.activeClientLabel.innerText = activeClient.name;
    els.activeClientLabel.parentElement.style.opacity = "1";
  } else {
    els.activeClientLabel.innerText = "Asnjë Klient";
    els.activeClientLabel.parentElement.style.opacity = "0.5";
  }
}

// Setup Event Listeners
function setupEventListeners() {
  // Navigation
  els.navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const tab = item.getAttribute('data-tab');
      switchTab(tab);
    });
  });

  // Role Switching event
  if (els.roleSelector) {
    els.roleSelector.addEventListener('change', (e) => {
      handleRoleChange(e.target.value);
    });
  }

  // Client Modals
  els.newClientBtn.addEventListener('click', openCreateModal);
  els.emptyStateCreateBtn.addEventListener('click', openCreateModal);
  els.cancelCreateBtn.addEventListener('click', closeCreateModal);
  
  els.createClientForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleCreateClient();
  });

  // Configurator Tab Events
  els.addServiceRowBtn.addEventListener('click', () => addServiceRow());
  
  els.hasIntegration.addEventListener('change', (e) => {
    toggleIntegrationView(e.target.checked);
  });

  els.botConfigForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSaveConfig();
  });

  // Prompt Generator Copy & Download
  els.copyPromptBtn.addEventListener('click', copyPromptToClipboard);
  els.downloadConfigJsonBtn.addEventListener('click', downloadClientJson);

  // Chat Simulator Events
  els.simInputForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSendUserMsg();
  });
  
  els.resetChatBtn.addEventListener('click', () => {
    resetChat();
  });

  // Reservations Tracker
  els.clearLeadsBtn.addEventListener('click', () => {
    if (confirm("Jeni të sigurt që dëshironi të fshini të gjitha rezervimet e simuluara?")) {
      state.leads = [];
      saveData();
      renderLeads();
      updateStats();
    }
  });

  if (els.exportExcelBtn) {
    els.exportExcelBtn.addEventListener('click', handleExportToExcel);
  }
}

// Switch between dashboard tabs
function switchTab(tabId) {
  state.currentTab = tabId;
  
  // Toggle Sidebar visual state
  els.navItems.forEach(item => {
    if (item.getAttribute('data-tab') === tabId) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  // Toggle visible panel
  els.tabPanels.forEach(panel => {
    if (panel.id === `tab-${tabId}`) {
      panel.style.display = "block";
    } else {
      panel.style.display = "none";
    }
  });

  // Handle Tab-specific updates
  if (tabId === "clients") {
    els.pageTitle.innerText = "Klientët (Directory)";
    els.newClientBtn.style.display = state.userRole === "super-admin" ? "inline-flex" : "none";
    renderClients();
  } else if (tabId === "configurator") {
    els.pageTitle.innerText = "Konfiguro Botin";
    els.newClientBtn.style.display = "none";
    loadActiveClientToForm();
  } else if (tabId === "prompt") {
    els.pageTitle.innerText = "Gjeneratori i Promptit";
    els.newClientBtn.style.display = "none";
    renderGeneratedPrompt();
  } else if (tabId === "simulator") {
    els.pageTitle.innerText = "WhatsApp Simulator";
    els.newClientBtn.style.display = "none";
    initChatSimulator();
  } else if (tabId === "reservations") {
    els.pageTitle.innerText = "Rezervimet & Leads";
    els.newClientBtn.style.display = "none";
    renderLeads();
  }
}

// Update Top Dashboard Statistics
function updateStats() {
  els.statTotalClients.innerText = state.clients.length;
  
  let totalServices = 0;
  state.clients.forEach(c => {
    if (c.services && c.services.length) {
      totalServices += c.services.length;
    }
  });
  els.statTotalServices.innerText = totalServices;
  
  // Filter leads based on active role for statistics
  const leadsForStats = state.userRole === "biz-admin"
    ? state.leads.filter(l => l.clientId === state.activeClientId)
    : state.leads;
    
  els.statTotalBookings.innerText = leadsForStats.length;
  
  if (leadsForStats.length > 0) {
    const confirmedCount = leadsForStats.filter(l => l.status === "Confirmed").length;
    const rate = Math.round((confirmedCount / leadsForStats.length) * 100);
    els.statConversion.innerText = `${rate}%`;
  } else {
    els.statConversion.innerText = "0%";
  }
}

// Render the grid of client cards
function renderClients() {
  els.clientsGrid.innerHTML = "";
  
  if (state.clients.length === 0) {
    els.clientsGrid.style.display = "none";
    els.clientsEmptyState.style.display = "flex";
    return;
  }
  
  els.clientsGrid.style.display = "grid";
  els.clientsEmptyState.style.display = "none";

  state.clients.forEach(client => {
    const isActive = client.id === state.activeClientId;
    const serviceCount = client.services ? client.services.length : 0;
    
    const card = document.createElement('div');
    card.className = `card ${isActive ? 'active-card' : ''}`;
    if (isActive) {
      card.style.borderColor = "var(--color-whatsapp)";
      card.style.boxShadow = "var(--shadow-glow)";
    }
    
    card.innerHTML = `
      <div class="card-header">
        <div>
          <h4 class="card-title">${client.name}</h4>
          <span class="card-subtitle">${client.type}</span>
        </div>
        <span class="badge ${client.hasIntegration ? 'badge-success' : 'badge-info'}">
          ${client.hasIntegration ? 'Auto booking' : 'SMS Booking'}
        </span>
      </div>
      
      <div class="card-body">
        <div class="info-item">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
          <span>Adresa: ${client.location || 'Pa specifikuar'}</span>
        </div>
        <div class="info-item">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          <span>Orari: ${client.hours || 'Pa specifikuar'}</span>
        </div>
        <div class="info-item">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
          <span>Shërbime: ${serviceCount} të regjistruara</span>
        </div>
      </div>
      
      <div class="card-footer">
        <button class="btn btn-secondary btn-sm select-client-btn" data-id="${client.id}">
          ${isActive ? '★ Aktiv' : 'Zgjidh'}
        </button>
        <div class="card-actions">
          <button class="btn btn-secondary btn-sm clone-client-btn" data-id="${client.id}" title="Klo/Dupliko këtë konfigurim për një klient të ri">
            Klonim
          </button>
          <button class="btn btn-danger btn-sm delete-client-btn" data-id="${client.id}">
            Fshi
          </button>
        </div>
      </div>
    `;
    
    // Wire button events
    card.querySelector('.select-client-btn').addEventListener('click', (e) => {
      setActiveClient(client.id);
    });
    
    card.querySelector('.clone-client-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      handleCloneClient(client.id);
    });

    card.querySelector('.delete-client-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      handleDeleteClient(client.id);
    });
    
    els.clientsGrid.appendChild(card);
  });
}

// Modal handling
function openCreateModal() {
  els.createClientModal.classList.add('active');
  els.newClientName.value = "";
  els.newClientName.focus();
}

function closeCreateModal() {
  els.createClientModal.classList.remove('active');
}

// Create a new client and direct them to the configuration panel
function handleCreateClient() {
  const name = els.newClientName.value.trim();
  const type = els.newClientType.value;
  
  if (!name) return;
  
  const newClient = {
    id: `client-${Date.now()}`,
    name: name,
    type: type,
    hours: "E hënë - E shtunë 09:00 - 20:00",
    location: "Tiranë, Shqipëri",
    services: [
      { name: "Konsultë / Shërbimi Bazë", price: "1000", duration: "30" }
    ],
    hasIntegration: false,
    webhookUrl: ""
  };
  
  state.clients.push(newClient);
  state.activeClientId = newClient.id;
  
  saveData();
  closeCreateModal();
  updateActiveClientLabel();
  renderClients();
  updateStats();
  
  // Onboard immediately to configurator tab
  switchTab("configurator");
}

// Core SaaS Capability: Clone/Duplicate bot for new clients instantly!
function handleCloneClient(clientId) {
  const sourceClient = state.clients.find(c => c.id === clientId);
  if (!sourceClient) return;
  
  const clone = JSON.parse(JSON.stringify(sourceClient));
  clone.id = `client-${Date.now()}`;
  clone.name = `${sourceClient.name} (Klon)`;
  
  state.clients.push(clone);
  state.activeClientId = clone.id;
  
  saveData();
  updateActiveClientLabel();
  renderClients();
  updateStats();
  
  alert(`Boti "${sourceClient.name}" u klonua me sukses! Zgjodhëm klientin "${clone.name}" si aktiv.`);
}

function handleDeleteClient(clientId) {
  if (!confirm("Jeni të sigurt që dëshironi ta fshini këtë klient dhe të gjithë konfigurimin e tij?")) return;
  
  state.clients = state.clients.filter(c => c.id !== clientId);
  
  // Adjust active client if we deleted the current active one
  if (state.activeClientId === clientId) {
    state.activeClientId = state.clients.length > 0 ? state.clients[0].id : null;
  }
  
  saveData();
  updateActiveClientLabel();
  renderClients();
  updateStats();
}

function setActiveClient(clientId) {
  state.activeClientId = clientId;
  saveData();
  updateActiveClientLabel();
  renderClients();
}

// Configurator loader
function loadActiveClientToForm() {
  const activeClient = state.clients.find(c => c.id === state.activeClientId);
  
  if (!activeClient) {
    els.noActiveClientAlert.style.display = "flex";
    els.configuratorContent.style.display = "none";
    return;
  }
  
  els.noActiveClientAlert.style.display = "none";
  els.configuratorContent.style.display = "block";
  
  // Fill text boxes
  els.bizName.value = activeClient.name;
  els.bizType.value = activeClient.type;
  els.bizHours.value = activeClient.hours || "";
  els.bizLocation.value = activeClient.location || "";
  els.hasIntegration.checked = activeClient.hasIntegration;
  els.webhookUrl.value = activeClient.webhookUrl || "";
  
  // Fill WhatsApp credentials
  els.waPhoneId.value = activeClient.waPhoneId || "";
  els.waToken.value = activeClient.waToken || "";
  els.openAiKey.value = activeClient.openAiKey || "";
  
  toggleIntegrationView(activeClient.hasIntegration);
  
  // Load services table rows
  els.servicesList.innerHTML = "";
  if (activeClient.services && activeClient.services.length > 0) {
    activeClient.services.forEach(s => addServiceRow(s.name, s.price, s.duration));
  } else {
    addServiceRow();
  }
}

function toggleIntegrationView(checked) {
  if (checked) {
    els.webhookGroup.style.display = "flex";
    els.manualBookingNotice.style.display = "none";
  } else {
    els.webhookGroup.style.display = "none";
    els.manualBookingNotice.style.display = "block";
  }
}

// Add row to services and prices catalog editor
function addServiceRow(name = "", price = "", duration = "30") {
  const row = document.createElement('div');
  row.className = "service-row";
  row.innerHTML = `
    <input type="text" class="srv-name" placeholder="Emri i shërbimit (p.sh. Qethje)" value="${name}" required>
    <input type="text" class="srv-price" placeholder="Çmimi (Lek)" value="${price}" required>
    <input type="text" class="srv-duration" placeholder="Koha (min)" value="${duration}" required>
    <button type="button" class="btn btn-danger btn-sm remove-row-btn" style="padding:10px;">
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="width:16px;height:16px;margin:0;">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
      </svg>
    </button>
  `;
  
  row.querySelector('.remove-row-btn').addEventListener('click', () => {
    row.remove();
  });
  
  els.servicesList.appendChild(row);
}

// Save active client config
function handleSaveConfig() {
  const activeClient = state.clients.find(c => c.id === state.activeClientId);
  if (!activeClient) return;
  
  activeClient.name = els.bizName.value.trim();
  activeClient.type = els.bizType.value;
  activeClient.hours = els.bizHours.value.trim();
  activeClient.location = els.bizLocation.value.trim();
  activeClient.hasIntegration = els.hasIntegration.checked;
  activeClient.webhookUrl = els.webhookUrl.value.trim();
  
  // WhatsApp keys
  activeClient.waPhoneId = els.waPhoneId.value.trim();
  activeClient.waToken = els.waToken.value.trim();
  activeClient.openAiKey = els.openAiKey.value.trim();
  
  // Extract catalog items
  const serviceRows = els.servicesList.querySelectorAll('.service-row');
  const services = [];
  serviceRows.forEach(row => {
    const sName = row.querySelector('.srv-name').value.trim();
    const sPrice = row.querySelector('.srv-price').value.trim();
    const sDuration = row.querySelector('.srv-duration').value.trim();
    if (sName) {
      services.push({ name: sName, price: sPrice, duration: sDuration });
    }
  });
  
  activeClient.services = services;
  
  saveData();
  updateActiveClientLabel();
  updateStats();
  
  alert("Konfigurimi u ruajt me sukses!");
  
  // If Super Admin go back to clients, else stay in configurator form
  if (state.userRole === "super-admin") {
    switchTab("clients");
  } else {
    loadActiveClientToForm();
  }
}

// Compile the system prompt according to business information
function generatePromptString(client) {
  if (!client) return "Ju lutem zgjidhni një klient aktiv...";
  
  // Formats services list in bullet points
  let servicesText = "";
  if (client.services && client.services.length > 0) {
    servicesText = client.services.map(s => `- ${s.name}: ${s.price} Lek (${s.duration} min)`).join('\n  ');
  } else {
    servicesText = "- Shërbimet/Çmimet: Janë në konfirmim e sipër.";
  }
  
  let bookingInstruction = "";
  if (client.hasIntegration) {
    bookingInstruction = "[NËSE KA INTEGRIM ME KALENDAR]: Kontrollo disponueshmërinë në kalendar automatikisht dhe konfirmoji orarin.";
  } else {
    bookingInstruction = "[NËSE NUK KA INTEGRIM]: Kërkoji emrin dhe numrin e telefonit për të ruajtur kontaktin dhe thuaju: \"Rezervimi juaj u regjistrua përkohësisht. Stafi do t'ju nisë një SMS konfirmimi brenda pak minutave.\"";
  }

  return `# ROLI DHE KONTEKSTI
Ti je një Asistent Virtual Inteligjent (Chatbot) i integruar në WhatsApp për biznesin me emër: ${client.name} (Lloji i biznesit: ${client.type}). 
Qëllimi yt është të automatizosh komunikimin, t'u përgjigjesh pyetjeve të shpeshta dhe të ndihmosh klientët të rezervojnë takime/orare ose të marrin informacion pa ndërhyrjen e stafit.

# PERSONALITETI DHE GJUHA
- Gjuha: Përgjigju gjithmonë në gjuhën shqipe, në mënyrë miqësore, profesionale dhe të qartë.
- Stili: Shkruaj shkurt, përdor pika (bullet points) për listat dhe përdor emoji me modorim që biseda në WhatsApp të duket natyrale.

# BAZA E TË DHËNAVE TË BIZNESIT (KNOWLEDGE BASE)
Përdor vetëm informacionin e mëposhtëm për t'u përgjigjur:
- Shërbimet dhe Çmimet:
  ${servicesText}
- Orari i punës: ${client.hours}
- Lokacioni: ${client.location}

# FUNKSIONI KRYESOR: REZERVIMI I ORAREVE / TAKIMEVE
Kur një klient kërkon të lërë një orar (p.sh. për qethje, kontroll, apo riparim):
1. Pyete për shërbimin specifik që dëshiron.
2. Pyete për ditën dhe orën e preferuar.
3. ${bookingInstruction}

# RRJEDHA E BISEDËS (WORKFLOW)
- Fillimi: Përshëndet klientin dhe tregoi se çfarë mund të bëjë për të (p.sh. "Përshëndetje! Mirë se vini në ${client.name}. Unë jam asistenti virtual. Mund t'ju ndihmoj të lini një orar, të shikoni çmimet tona ose të mësoni vendndodhjen. Si mund t'ju ndihmoj sot?").
- Kalimi te Njeriu (Human Handoff): Nëse klienti bën një pyetje shumë specifike që nuk është në bazën e të dhënave, ose kërkon me ngulm të flasë me një person, thuaj: "Po ju kaloj menjëherë te një nga menaxherët tanë. Ju lutem prisni një moment ose lini mesazhin tuaj këtu." dhe dërgo njoftim te stafi.

# KUFIZIMET CRUCIALE
- MOS shpik asnjë çmim, shërbim apo orar takimi nëse nuk është i konfirmuar në sistem.
- Qëndro gjithmonë brenda fushës së biznesit aktual. Mos iu përgjigj pyetjeve jashtë kësaj teme.`;
}

// Generate Prompt tab
function renderGeneratedPrompt() {
  const activeClient = state.clients.find(c => c.id === state.activeClientId);
  const prompt = generatePromptString(activeClient);
  els.generatedPromptText.innerText = prompt;
}

// Copy prompt clipboard helper
function copyPromptToClipboard() {
  const activeClient = state.clients.find(c => c.id === state.activeClientId);
  if (!activeClient) return;
  
  const text = generatePromptString(activeClient);
  navigator.clipboard.writeText(text).then(() => {
    alert("Prompti u kopjua në clipboard!");
  }).catch(err => {
    console.error("Copi epërfundoi me gabim: ", err);
  });
}

// Download JSON Settings
function downloadClientJson() {
  const activeClient = state.clients.find(c => c.id === state.activeClientId);
  if (!activeClient) return;
  
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(activeClient, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", `bizbot_config_${activeClient.name.toLowerCase().replace(/\s+/g, '_')}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

// ==========================================
// WHATSAPP CHAT SIMULATOR ENGINE (ALBANIAN)
// ==========================================
let chatMessages = [];

function initChatSimulator() {
  const activeClient = state.clients.find(c => c.id === state.activeClientId);
  if (!activeClient) {
    alert("Zgjidhni një klient aktiv më parë.");
    switchTab("clients");
    return;
  }
  
  // Set headers
  els.simSidebarClientName.innerText = activeClient.name;
  els.simHeaderClientName.innerText = activeClient.name;
  els.simSidebarClientName.previousElementSibling.innerText = activeClient.name.charAt(0);
  els.simHeaderAvatar.innerText = activeClient.name.charAt(0);
  
  resetChat();
}

function resetChat() {
  chatMessages = [];
  els.simMessageStream.innerHTML = "";
  
  // Reset booking finite state machine
  state.simState = {
    step: "idle",
    bookingData: {
      service: "",
      dateTime: "",
      name: "",
      phone: ""
    }
  };
  
  // Send first bot message
  const activeClient = state.clients.find(c => c.id === state.activeClientId);
  const welcomeText = `Përshëndetje! Mirë se vini në *${activeClient.name}*. Unë jam asistenti virtual. Mund t'ju ndihmoj të lini një orar, të shikoni çmimet tona ose të mësoni vendndodhjen. Si mund t'ju ndihmoj sot? 😊`;
  
  addChatMessage("bot", welcomeText);
  updateSidebarMsgPreview(welcomeText);
}

function addChatMessage(sender, text) {
  const time = new Date().toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' });
  
  chatMessages.push({ sender, text, time });
  
  const bubble = document.createElement('div');
  bubble.className = `sim-msg-bubble ${sender === 'bot' ? 'sim-msg-bot' : 'sim-msg-user'}`;
  
  bubble.innerHTML = `
    ${text}
    <div class="sim-msg-meta">
      <span>${time}</span>
      ${sender === 'bot' ? `
        <svg viewBox="0 0 16 15" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M15 3L6.33333 12L2 7.5" stroke="#53bdeb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      ` : ''}
    </div>
  `;
  
  els.simMessageStream.appendChild(bubble);
  
  // Auto-scroll chat container
  els.simMessageStream.scrollTop = els.simMessageStream.scrollHeight;
}

function updateSidebarMsgPreview(text) {
  els.simChatLastMsg.innerText = text;
  els.simChatLastTime.innerText = new Date().toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' });
}

// Send user message and trigger Bot logic
function handleSendUserMsg() {
  const userText = els.simInputText.value.trim();
  if (!userText) return;
  
  // Render user bubble
  addChatMessage("user", userText);
  els.simInputText.value = "";
  updateSidebarMsgPreview(userText);
  
  // Trigger chatbot thinking animation
  showTypingIndicator();
  
  setTimeout(() => {
    removeTypingIndicator();
    processBotResponse(userText);
  }, 1000);
}

function showTypingIndicator() {
  const indicator = document.createElement('div');
  indicator.id = "typingIndicator";
  indicator.className = "sim-msg-bubble sim-msg-bot";
  indicator.innerText = "duke shkruar...";
  els.simMessageStream.appendChild(indicator);
  els.simMessageStream.scrollTop = els.simMessageStream.scrollHeight;
}

function removeTypingIndicator() {
  const indicator = document.getElementById('typingIndicator');
  if (indicator) indicator.remove();
}

// Dynamic response builder matching the client prompt rules
function processBotResponse(inputText) {
  const activeClient = state.clients.find(c => c.id === state.activeClientId);
  if (!activeClient) return;

  const text = inputText.toLowerCase();
  let response = "";
  
  // Check if we are currently in a booking flow sequence
  if (state.simState.step !== "idle") {
    handleBookingFlow(text, inputText, activeClient);
    return;
  }
  
  // Service list queries
  if (text.includes("cmim") || text.includes("shërbim") || text.includes("sherbim") || text.includes("sa kusht") || text.includes("menu")) {
    let serviceList = "";
    if (activeClient.services && activeClient.services.length > 0) {
      serviceList = activeClient.services.map(s => `• *${s.name}* - ${s.price} Lek (${s.duration} min)`).join('\n');
    } else {
      serviceList = "Nuk ka shërbime të listuara për momentin.";
    }
    
    response = `Këtu janë shërbimet dhe çmimet tona për *${activeClient.name}*:\n\n${serviceList}\n\nA dëshironi të rezervoni një takim? Shkruani "rezervim" për të filluar. 📅`;
  }
  // Address/Location queries
  else if (text.includes("ku jeni") || text.includes("adres") || text.includes("lokacion") || text.includes("vendndodh") || text.includes("harta")) {
    response = `📍 Vendndodhja jonë është: \n*${activeClient.location}*.\n\nJu mirëpresim!`;
  }
  // Operating Hours queries
  else if (text.includes("orar") || text.includes("hapur") || text.includes("punoni") || text.includes("oraret")) {
    response = `🕒 Orari ynë i punës është:\n*${activeClient.hours}*.\n\nRezervoni orarin tuaj të preferuar para se të vini!`;
  }
  // Start Booking Flow query
  else if (text.includes("rezerv") || text.includes("orar takimi") || text.includes("dua orar") || text.includes("dua te qethem") || text.includes("takim") || text.includes("rezervo")) {
    state.simState.step = "awaiting_service";
    
    let optionsText = "";
    if (activeClient.services && activeClient.services.length > 0) {
      optionsText = activeClient.services.map((s, idx) => `${idx + 1}. *${s.name}*`).join('\n');
    }
    
    response = `Shkëlqyeshëm! Le të rezervojmë një orar. 📅\n\nCilin shërbim dëshironi? (Shkruani emrin ose numrin e shërbimit):\n\n${optionsText}`;
  }
  // Human handoff request
  else if (text.includes("operator") || text.includes("person") || text.includes("staf") || text.includes("menaxher") || text.includes("flas me dike")) {
    response = `Po ju kaloj menjëherë te një nga menaxherët tanë. Ju lutem prisni një moment ose lini mesazhin tuaj këtu. 🧑‍💼`;
  }
  // Greeting queries
  else if (text.includes("pershendetje") || text.includes("përshëndetje") || text.includes("tung") || text.includes("tungjatjeta") || text.includes("mirmengjes") || text.includes("mbasdite") || text.includes("mirdita")) {
    response = `Përshëndetje! Mirë se vini përsëri në *${activeClient.name}*. Si mund t'ju ndihmoj sot? Mund të shkruani për shërbimet, oraret, lokacionin ose rezervoni një orar direkt. 💈💬`;
  }
  // Default fallback
  else {
    response = `Më falni, nuk e kuptova plotësisht. Unë jam një asistent virtual dhe mund t'ju ndihmoj me:\n• Lista e çmimeve (Shkruani "cmimet")\n• Lokacioni (Shkruani "adresa")\n• Orari i punës (Shkruani "orari")\n• Rezervim takimi (Shkruani "rezervo")\n\nNëse doni të flisni me stafin, shkruani "operator".`;
  }
  
  addChatMessage("bot", response);
  updateSidebarMsgPreview(response);
}

// Booking flow multi-step state machine
function handleBookingFlow(text, rawInput, activeClient) {
  let response = "";
  
  if (state.simState.step === "awaiting_service") {
    // Check if input is a index number or name
    let matchedService = null;
    const inputIdx = parseInt(text) - 1;
    
    if (!isNaN(inputIdx) && activeClient.services[inputIdx]) {
      matchedService = activeClient.services[inputIdx].name;
    } else {
      // search by name match
      const found = activeClient.services.find(s => text.includes(s.name.toLowerCase()));
      if (found) matchedService = found.name;
    }
    
    if (matchedService) {
      state.simState.bookingData.service = matchedService;
      state.simState.step = "awaiting_datetime";
      response = `Zgjodhët: *${matchedService}*.\n\nNë cilën ditë dhe orë do të dëshironit ta kryenit takimin? (p.sh., Nesër në 14:00, ose E mërkurë në 10:30)`;
    } else {
      response = `Më falni, nuk e gjeta atë shërbim. Ju lutem shkruani saktë emrin e shërbimit ose numrin përkatës.`;
    }
  } 
  
  else if (state.simState.step === "awaiting_datetime") {
    state.simState.bookingData.dateTime = rawInput;
    
    if (activeClient.hasIntegration) {
      // Automated Integration confirmed immediately
      const newLead = {
        id: `lead-${Date.now()}`,
        clientId: activeClient.id,
        clientName: activeClient.name,
        customerName: "Klient Testues (Automated)",
        customerPhone: "+35569XXXXXXX",
        serviceName: state.simState.bookingData.service,
        dateTime: rawInput,
        isAutomated: true,
        status: "Confirmed"
      };
      
      state.leads.push(newLead);
      saveData();
      
      // Simulate webhook call
      simulateWebhookCall(activeClient.webhookUrl, newLead);
      
      response = `🎉 U krye! E verifikova disponueshmërinë në kalendar dhe takimi juaj është konfirmuar për shërbimin *${state.simState.bookingData.service}* më *${rawInput}*. Ju presim! 📅`;
      state.simState.step = "idle"; // reset
      updateStats();
    } else {
      // Requires manual user details gathering
      state.simState.step = "awaiting_name";
      response = `Perfekt, orari *${rawInput}* u regjistrua përkohësisht. \n\nJu lutem më shkruani Emrin dhe Mbiemrin tuaj për konfirmim:`;
    }
  } 
  
  else if (state.simState.step === "awaiting_name") {
    state.simState.bookingData.name = rawInput;
    state.simState.step = "awaiting_phone";
    response = `Faleminderit *${rawInput}*.\n\nSë fundmi, na jepni një numër kontakti (telefon) ku stafi mund t'ju dërgojë SMS konfirmimi:`;
  } 
  
  else if (state.simState.step === "awaiting_phone") {
    state.simState.bookingData.phone = rawInput;
    
    const newLead = {
      id: `lead-${Date.now()}`,
      clientId: activeClient.id,
      clientName: activeClient.name,
      customerName: state.simState.bookingData.name,
      customerPhone: rawInput,
      serviceName: state.simState.bookingData.service,
      dateTime: state.simState.bookingData.dateTime,
      isAutomated: false,
      status: "Pending"
    };
    
    state.leads.push(newLead);
    saveData();
    
    response = `Rezervimi juaj u regjistrua përkohësisht për shërbimin *${state.simState.bookingData.service}* më *${state.simState.bookingData.dateTime}*. Stafi i *${activeClient.name}* do t'ju nisë një SMS konfirmimi te numri *${rawInput}* brenda pak minutave. Faleminderit! 💬`;
    
    // Reset state
    state.simState.step = "idle";
    updateStats();
  }
  
  addChatMessage("bot", response);
  updateSidebarMsgPreview(response);
}

// Simulate webhook delivery to Make.com or Zapier
function simulateWebhookCall(url, payload) {
  console.log(`[Webhook Dispatcher] Nisi webhook payload drejt ${url || 'Mock endpoint'}`);
  console.log(payload);
  
  if (url && url.startsWith('http')) {
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(res => {
      console.log("[Webhook Dispatcher] Sukses!", res.status);
    }).catch(err => {
      console.warn("[Webhook Dispatcher] Gabim gjatë postimit të webhook-ut:", err);
    });
  }
}

// Render Reservations table logs
function renderLeads() {
  els.leadsTableBody.innerHTML = "";
  
  // Filter leads based on active role
  let filteredLeads = state.leads;
  if (state.userRole === "biz-admin") {
    filteredLeads = state.leads.filter(l => l.clientId === state.activeClientId);
  }
  
  if (filteredLeads.length === 0) {
    els.leadsTableBody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center; color:var(--text-muted); padding:30px;">
          Nuk ka asnjë rezervim të regjistruar për këtë biznes.
        </td>
      </tr>
    `;
    return;
  }

  // Render rows in reverse order (newest first)
  [...filteredLeads].reverse().forEach(lead => {
    const tr = document.createElement('tr');
    
    let badgeClass = "badge-info";
    let statusText = "Në pritje (Pending)";
    if (lead.status === "Confirmed") {
      badgeClass = "badge-success";
      statusText = "I Konfirmuar";
    } else if (lead.status === "Canceled") {
      badgeClass = "badge-danger";
      statusText = "I Anuluar";
    }
    
    tr.innerHTML = `
      <td style="font-weight:600;">${lead.clientName}</td>
      <td>${lead.customerName}</td>
      <td>${lead.customerPhone}</td>
      <td>${lead.serviceName}</td>
      <td style="color:#e9edef;">${lead.dateTime}</td>
      <td>${lead.isAutomated ? 'Automated' : 'SMS Manual'}</td>
      <td>
        <span class="badge ${badgeClass}">${statusText}</span>
      </td>
      <td>
        <div style="display:flex; gap:6px;">
          ${lead.status === "Pending" ? `
            <button class="btn btn-secondary btn-sm confirm-lead-btn" data-id="${lead.id}" style="padding:4px 8px; font-size:11px; background: rgba(16,185,129,0.2); border-color: rgba(16,185,129,0.3); color: var(--color-success);">
              Konfirmo
            </button>
          ` : ''}
          <button class="btn btn-secondary btn-sm cancel-lead-btn" data-id="${lead.id}" style="padding:4px 8px; font-size:11px; color:var(--text-secondary);">
            Fshi
          </button>
        </div>
      </td>
    `;
    
    // Wire up events
    const confirmBtn = tr.querySelector('.confirm-lead-btn');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        lead.status = "Confirmed";
        saveData();
        renderLeads();
        updateStats();
      });
    }
    
    tr.querySelector('.cancel-lead-btn').addEventListener('click', () => {
      state.leads = state.leads.filter(l => l.id !== lead.id);
      saveData();
      renderLeads();
      updateStats();
    });
    
    els.leadsTableBody.appendChild(tr);
  });
}

// Handle multi-tenant role change (Agency Super Admin vs Business Admin Client Owner)
function handleRoleChange(role) {
  state.userRole = role;
  
  // Query sidebar navigation elements
  const navClients = document.querySelector('.nav-item[data-tab="clients"]');
  const navPrompt = document.querySelector('.nav-item[data-tab="prompt"]');
  const navSimulator = document.querySelector('.nav-item[data-tab="simulator"]');
  
  if (role === "biz-admin") {
    // Hide administrative agency panels
    if (navClients) navClients.style.display = "none";
    if (navPrompt) navPrompt.style.display = "none";
    if (navSimulator) navSimulator.style.display = "none";
    
    // Hide client creation button
    els.newClientBtn.style.display = "none";
    
    // Auto redirect to configuration page if on admin panels
    if (state.currentTab === "clients" || state.currentTab === "prompt" || state.currentTab === "simulator") {
      switchTab("configurator");
    }
  } else {
    // Restore all administrative options for Super Admin
    if (navClients) navClients.style.display = "flex";
    if (navPrompt) navPrompt.style.display = "flex";
    if (navSimulator) navSimulator.style.display = "flex";
    
    if (state.currentTab === "clients") {
      els.newClientBtn.style.display = "inline-flex";
    }
  }
  
  // Recompute reservations listing and stats
  renderLeads();
  updateStats();
}

// Export Reservations to Microsoft Excel (.CSV)
function handleExportToExcel() {
  let exportLeads = state.leads;
  if (state.userRole === "biz-admin") {
    exportLeads = state.leads.filter(l => l.clientId === state.activeClientId);
  }
  
  if (exportLeads.length === 0) {
    alert("Nuk ka asnjë rezervim të regjistruar për t'u eksportuar!");
    return;
  }
  
  // Excel CSV compiling with UTF-8 BOM byte order mark to display Albanian characters correctly in Excel
  let csvContent = "\uFEFF"; 
  csvContent += "Biznesi,Emri Konsumatorit,Telefon,Sherbimi,Data dhe Ora,Lloji i Rezervimit,Statusi\n";
  
  exportLeads.forEach(lead => {
    const row = [
      `"${lead.clientName.replace(/"/g, '""')}"`,
      `"${lead.customerName.replace(/"/g, '""')}"`,
      `"${lead.customerPhone.replace(/"/g, '""')}"`,
      `"${lead.serviceName.replace(/"/g, '""')}"`,
      `"${lead.dateTime.replace(/"/g, '""')}"`,
      `"${lead.isAutomated ? 'Automated' : 'SMS Manual'}"`,
      `"${lead.status === 'Confirmed' ? 'I Konfirmuar' : 'Në Pritje'}"`
    ].join(",");
    csvContent += row + "\n";
  });
  
  // Generate download anchor link
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `rezervimet_bizbot_${state.userRole === 'biz-admin' ? 'klienti' : 'agjencia'}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Sync configurations with Node.js server
function syncWithWebhookServer(clients) {
  fetch('http://localhost:3000/api/clients', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(clients)
  }).then(res => {
    console.log("[Sync Node.js] Te dhenat u sinkronizuan me serverin!");
  }).catch(err => {
    console.log("[Sync Node.js] Serveri lokal nuk eshte ndezur. Sync u anashkalua.");
  });
}

// Boot up app on DOM Content Loaded
document.addEventListener('DOMContentLoaded', init);
