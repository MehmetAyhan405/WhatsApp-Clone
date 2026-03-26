require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// Koleksiyonlar (Çakışmayı önlemek için wa_ öneki eklendi)
const kullanicilarCol = db.collection('wa_kullanicilar');
const mesajlarCol = db.collection('wa_mesajlar_by_sohbet');
const sohbetlerCol = db.collection('wa_sohbetler_by_kullanici');

// Koleksiyonları otomatik oluştur (eğer yoksa)
async function setupCollections() {
  try {
    console.log("Astra DB Bağlantısı Kuruluyor...");
    const collections = await db.listCollections();
    const names = collections.map(c => c.name);
    
    if (!names.includes('wa_kullanicilar')) await db.createCollection('wa_kullanicilar');
    if (!names.includes('wa_mesajlar_by_sohbet')) await db.createCollection('wa_mesajlar_by_sohbet');
    if (!names.includes('wa_sohbetler_by_kullanici')) await db.createCollection('wa_sohbetler_by_kullanici');
    
    console.log("Astra DB Koleksiyonları Başarıyla Hazırlandı.");
  } catch (err) {
    console.error("KRİTİK HATA - Astra DB Bağlantısı Başarısız:");
    console.error("Hata Detayı:", err.message);
    if (err.response) {
       console.error("API Yanıtı:", JSON.stringify(err.response.data));
    }
  }
}

setupCollections();

// ===== KULLANICI KAYIT =====
app.post('/api/kullanicilar', async (req, res) => {
  const { telefon, ad, avatar, hakkinda } = req.body;
  try {
    await kullanicilarCol.findOneAndUpdate(
      { _id: telefon },
      { 
        $set: { 
          ad: ad || telefon, 
          avatar: avatar || '👤',
          hakkinda: hakkinda || 'Merhaba, WhatsApp kullanıyorum!',
          son_gorulen: new Date().toISOString()
        }
      },
      { upsert: true }
    );
    res.status(201).json({ mesaj: 'Kullanici kaydedildi', telefon });
  } catch (err) {
    res.status(500).json({ hata: err.message });
  }
});

// ===== MESAJ GONDER =====
app.post('/api/mesajlar', async (req, res) => {
  const { gonderen, alici, icerik } = req.body;
  const sohbet_id = [gonderen, alici].sort().join('_');
  const mesaj_zamani = new Date().toISOString();
  const mesaj_id = uuidv4();

  try {
    // 1. Mesajı kaydet
    await mesajlarCol.insertOne({
      _id: mesaj_id,
      sohbet_id,
      mesaj_zamani,
      gonderen,
      icerik,
      okundu: false
    });

    // 2. Gonderenin ve alıcının sohbet listesini güncelle
    const updateChat = async (owner, other) => {
      const otherUser = await kullanicilarCol.findOne({ _id: other });
      const currentChat = await sohbetlerCol.findOne({ _id: `${owner}_${sohbet_id}` });
      
      const unreadCount = owner === alici ? (currentChat?.okunmamis_sayisi || 0) + 1 : 0;

      await sohbetlerCol.findOneAndReplace(
        { _id: `${owner}_${sohbet_id}` },
        {
          _id: `${owner}_${sohbet_id}`,
          telefon: owner,
          son_mesaj_zamani: mesaj_zamani,
          sohbet_id,
          karsi_telefon: other,
          karsi_ad: otherUser?.ad || other,
          karsi_avatar: otherUser?.avatar || '👤',
          son_mesaj: icerik,
          okunmamis_sayisi: unreadCount
        },
        { upsert: true }
      );
    };

    await updateChat(gonderen, alici);
    await updateChat(alici, gonderen);

    res.status(201).json({ mesaj_id, sohbet_id, mesaj_zamani });
  } catch (err) {
    res.status(500).json({ hata: err.message });
  }
});

// ===== MESAJLARI GETIR =====
app.get('/api/mesajlar/:sohbet_id', async (req, res) => {
  try {
    const cursor = mesajlarCol.find(
      { sohbet_id: req.params.sohbet_id },
      { sort: { mesaj_zamani: -1 }, limit: 50 }
    );
    const messages = await cursor.toArray();
    res.json(messages);
  } catch (err) {
    res.status(500).json({ hata: err.message });
  }
});

// ===== SOHBETLERI GETIR =====
app.get('/api/sohbetler/:telefon', async (req, res) => {
  try {
    const cursor = sohbetlerCol.find(
      { telefon: req.params.telefon },
      { sort: { son_mesaj_zamani: -1 } }
    );
    const chats = await cursor.toArray();
    res.json(chats);
  } catch (err) {
    res.status(500).json({ hata: err.message });
  }
});

// ===== OKUNDU ISARETLE =====
app.patch('/api/mesajlar/:sohbet_id/okundu', async (req, res) => {
  const { okuyucu } = req.body;
  try {
    await sohbetlerCol.updateOne(
      { _id: `${okuyucu}_${req.params.sohbet_id}` },
      { $set: { okunmamis_sayisi: 0 } }
    );
    res.json({ mesaj: 'Okundu' });
  } catch (err) {
    res.status(500).json({ hata: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`WhatsApp API (Astra DB): http://localhost:${PORT}`);
});
