/**
 * BizBot AI - WhatsApp Cloud API Webhook & AI Automation Server
 * 
 * Ky server është gati për prodhim për të lidhur chatbot-et tuaja me WhatsApp-in e vërtetë.
 * Menaxhon verifikimin e webhook-ut, marrjen e mesazheve, procesimin me OpenAI GPT në Shqip,
 * dhe dërgimin e mesazheve mbrapsht te klienti automatikisht.
 * 
 * Gjithashtu, çdo rezervim i konfirmuar shkruhet automatikisht në një skedar Excel (CSV).
 */

const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;
const CLIENTS_FILE = path.join(__dirname, 'clients.json');
const RESERVATIONS_CSV = path.join(__dirname, 'rezervimet_live.csv');

app.use(cors());
app.use(bodyParser.json());

// Tokeni i verifikimit për Webhook (Vendosni këtë te Meta Developer Portal)
const VERIFY_TOKEN = 'bizbot_verify_token';

// Sigurohemi që skedari i rezervimeve CSV ekziston me header-at përkatës
if (!fs.existsSync(RESERVATIONS_CSV)) {
  fs.writeFileSync(RESERVATIONS_CSV, '\uFEFFBiznesi,Konsumatori,Telefon,Sherbimi,Data_Ora,Statusi\n', 'utf-8');
}

// Helper për të lexuar klientët e regjistruar nga paneli
function readClients() {
  try {
    if (fs.existsSync(CLIENTS_FILE)) {
      const data = fs.readFileSync(CLIENTS_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Gabim gjatë leximit të clients.json:', err.message);
  }
  return [];
}

// =======================================================
// API ENDPOINT: Synkronizimi i të dhënave nga Dashboard-i
// =======================================================
app.post('/api/clients', (req, res) => {
  try {
    const clients = req.body;
    fs.writeFileSync(CLIENTS_FILE, JSON.stringify(clients, null, 2), 'utf-8');
    console.log(`[Sync] U sinkronizuan me sukses ${clients.length} klientë nga dashboard.`);
    res.status(200).json({ success: true, message: 'Sinkronizimi u krye me sukses!' });
  } catch (err) {
    console.error('Gabim gjatë sinkronizimit:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// =======================================================
// WEBHOOK ENDPOINTS (WhatsApp Cloud API)
// =======================================================

// 1. Verifikimi i Webhook nga Meta (GET)
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode && token) {
    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
      console.log('[Webhook] Webhook u verifikua me sukses nga Meta!');
      res.status(200).send(challenge);
    } else {
      res.sendStatus(403);
    }
  } else {
    res.sendStatus(400);
  }
});

// 2. Marrja e mesazheve nga WhatsApp dhe procesimi i tyre (POST)
app.post('/webhook', async (req, res) => {
  // Meta dërgon status updates dhe mesazhe në të njëjtin webhook.
  // Duhet të kthejmë gjithmonë 200 OK për të shmangur bllokimin e webhook-ut.
  res.sendStatus(200);

  const body = req.body;

  // Verifikojmë nëse është një mesazh i vërtetë nga WhatsApp
  if (!body.object || body.object !== 'whatsapp_business_account') {
    return;
  }

  try {
    const entry = body.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    
    // Injorojmë eventet që nuk janë mesazhe (p.sh. status dërgimi sent/delivered/read)
    if (!value || !value.messages || value.messages.length === 0) {
      return;
    }

    const message = value.messages[0];
    const fromPhone = message.from; // Numri i klientit që shkruan
    const textBody = message.text?.body?.trim(); // Teksti i dërguar
    const phoneId = value.metadata?.phone_number_id; // ID e numrit tonë të WhatsApp-it marrës

    if (!textBody) {
      return;
    }

    console.log(`[WhatsApp] U mor mesazhi: "${textBody}" nga numri: ${fromPhone}`);

    // Gjejmë konfigurimin e biznesit për këtë Phone ID
    const clients = readClients();
    const client = clients.find(c => c.waPhoneId === phoneId) || clients[0]; // Merr të parin si fallback

    if (!client) {
      console.log('[Error] Nuk u gjet asnjë klient i konfiguruar në server.');
      return;
    }

    console.log(`[AI] Duke procesuar mesazhin për biznesin: ${client.name}`);

    // Përgatisim Promptin e Sistemit në Shqip
    const systemPrompt = compilePrompt(client);

    // Thërrasim OpenAI API për të marrë përgjigjen inteligjente
    if (!client.openAiKey) {
      console.log('[Error] Nuk është konfiguruar OpenAI API Key për këtë klient.');
      await sendWhatsAppMessage(phoneId, client.waToken, fromPhone, 
        `Përshëndetje nga *${client.name}*! Sistemi ynë është duke u konfiguruar dhe do të jetë gati së shpejti.`);
      return;
    }

    const aiReply = await generateAIResponse(client.openAiKey, systemPrompt, textBody, fromPhone);
    console.log(`[AI] Përgjigja e gjeneruar: "${aiReply}"`);

    // Dërgojmë mesazhin te klienti në WhatsApp
    await sendWhatsAppMessage(phoneId, client.waToken, fromPhone, aiReply);

    // KONTROLLO REZERVIMIN: Nëse biseda përmban një konfirmim rezervimi, e regjistrojmë në Excel (CSV)
    detectAndLogBooking(client.name, fromPhone, textBody, aiReply);

  } catch (error) {
    console.error('[Webhook Error] Gabim gjatë procesimit të webhook-ut:', error.message);
  }
});

// Helper për të përpiluar promptin e sistemit në shqip
function compilePrompt(client) {
  let servicesText = (client.services || [])
    .map(s => `- ${s.name}: ${s.price} Lek (${s.duration} min)`)
    .join('\n  ');

  let bookingInstruction = client.hasIntegration
    ? "Kontrollo disponueshmërinë në kalendar automatikisht dhe konfirmoji orarin."
    : "Kërkoji emrin dhe numrin e telefonit për të ruajtur kontaktin dhe thuaju: \"Rezervimi juaj u regjistrua përkohësisht. Stafi do t'ju nisë një SMS konfirmimi brenda pak minutave.\"";

  return `Ti je një Asistent Virtual Inteligjent (Chatbot) i integruar në WhatsApp për biznesin me emër: ${client.name} (Lloji i biznesit: ${client.type}).
Qëllimi yt është të automatizosh komunikimin, t'u përgjigjesh pyetjeve të shpeshta dhe të ndihmosh klientët të rezervojnë takime/orare ose të marrin informacion pa ndërhyrjen e stafit.

# PERSONALITETI DHE GJUHA
- Gjuha: Përgjigju gjithmonë në gjuhën shqipe, në mënyrë miqësore, profesionale dhe të qartë.
- Stili: Shkruaj shkurt, përdor pika (bullet points) për listat dhe emoji me modorim.

# BAZA E TË DHËNAVE TË BIZNESIT
- Shërbimet dhe Çmimet:
  ${servicesText || 'Konfirmohen së shpejti'}
- Orari i punës: ${client.hours || 'Pa specifikuar'}
- Lokacioni: ${client.location || 'Pa specifikuar'}

# FUNKSIONI KRYESOR: REZERVIMI I ORAREVE / TAKIMEVE
Kur një klient kërkon të lërë një orar:
1. Pyete për shërbimin specifik që dëshiron.
2. Pyete për ditën dhe orën e preferuar.
3. ${bookingInstruction}

# KUFIZIMET CRUCIALE
- MOS shpik asnjë çmim apo orar takimi që nuk është i konfirmuar.
- Mos iu përgjigj pyetjeve jashtë fushës së biznesit aktual.
- Kur rezervimi konfirmohet apo regjistrohet përkohësisht, thuaj qartë fjalën "RESERVIMI_U_REGJISTRUA" që sistemi ta kapë automatikisht.`;
}

// Thërrasim API e OpenAI
async function generateAIResponse(apiKey, systemPrompt, userMessage, customerPhone) {
  try {
    // Në një sistem real mund të mbajmë historikun e bisedës për çdo numër telefoni.
    // Për thjeshtësi, po përdorim vetëm mesazhin aktual dhe promptin e sistemit.
    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage }
        ],
        temperature: 0.7
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return response.data?.choices?.[0]?.message?.content || '';
  } catch (err) {
    console.error('Gabim nga OpenAI API:', err.response?.data || err.message);
    return 'Më falni, kemi një problem teknik momental. Ju lutem na shkruani pak më vonë.';
  }
}

// Dërgojmë mesazhin mbrapsht në WhatsApp përmes Graph API të Meta-s
async function sendWhatsAppMessage(phoneId, waToken, recipientPhone, text) {
  if (!waToken) {
    console.log('[Error] Nuk ka WhatsApp Token të konfiguruar. Nuk dërgohet dot mesazhi.');
    return;
  }
  
  try {
    await axios.post(
      `https://graph.facebook.com/v20.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        to: recipientPhone,
        type: 'text',
        text: { body: text }
      },
      {
        headers: {
          'Authorization': `Bearer ${waToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
    console.log(`[WhatsApp] U dërgua përgjigja te ${recipientPhone}`);
  } catch (err) {
    console.error('Gabim gjatë dërgimit të mesazhit në WhatsApp:', err.response?.data || err.message);
  }
}

// Detektojmë rezervimet dhe i shkruajmë në skedarin Excel (CSV)
function detectAndLogBooking(businessName, customerPhone, userMsg, aiReply) {
  try {
    // Kontrollojmë nëse përgjigja e AI-së ose inputi tregon konfirmim të orarit
    const isBookingConfirmed = 
      aiReply.includes('RESERVIMI_U_REGJISTRUA') || 
      aiReply.includes('Rezervimi juaj u regjistrua') || 
      aiReply.includes('konfirmuar') ||
      aiReply.includes('U krye! E verifikova');

    if (isBookingConfirmed) {
      console.log(`[Excel Log] Rezervim i detektuar për: ${businessName}. Duke e shkruar në Excel...`);
      
      // Pastrojmë fjalën kod nëse është shfaqur
      const cleanReply = aiReply.replace('RESERVIMI_U_REGJISTRUA', '').trim();
      
      // Mundemi të bëjmë një analizë të thjeshtë për shërbimin dhe orën
      let service = 'Shërbim i Përgjithshëm';
      let dateTimeStr = 'I paspecifikuar (Verifikoni bisedën)';

      // Shkruajmë rreshtin në CSV
      const row = [
        `"${businessName.replace(/"/g, '""')}"`,
        `"Klient WhatsApp"`,
        `"${customerPhone}"`,
        `"${service}"`,
        `"${dateTimeStr}"`,
        `"Confirmed"`
      ].join(',');

      fs.appendFileSync(RESERVATIONS_CSV, row + '\n', 'utf-8');
      console.log(`[Excel Log] U regjistrua me sukses në: ${RESERVATIONS_CSV}`);
    }
  } catch (err) {
    console.error('Gabim gjatë shkrimit në Excel:', err.message);
  }
}

// Ndizet Serveri
app.listen(PORT, () => {
  console.log(`\n🤖 BizBot AI - WhatsApp Webhook & Automation Server u ndez në portin ${PORT}!`);
  console.log(`🔗 Verifikoni Webhook-un tuaj në Meta te adresa: HTTP://<URL_PUBLIKE>/webhook`);
  console.log(`🔑 Token i Verifikimit: "bizbot_verify_token"`);
  console.log(`📊 Rezervimet Live shkruhen në: ${RESERVATIONS_CSV}\n`);
});
