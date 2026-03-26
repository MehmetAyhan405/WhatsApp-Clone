import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import './App.css';
import { 
  MessageSquareDiff, 
  MoreVertical, 
  Search, 
  Filter, 
  Archive, 
  Check, 
  CheckCheck, 
  Mic, 
  Paperclip, 
  Smile, 
  Send,
  Video,
  Phone,
} from 'lucide-react';

const API = 'http://localhost:5000/api';

function App() {
  const [telefon, setTelefon] = useState('');
  const [girisYapildi, setGirisYapildi] = useState(false);
  const [sohbetler, setSohbetler] = useState([]);
  const [aktivSohbet, setAktivSohbet] = useState(null);
  const [mesajlar, setMesajlar] = useState([]);
  const [yeniMesaj, setYeniMesaj] = useState('');
  const [yeniSohbetTel, setYeniSohbetTel] = useState('');
  const [yukleniyor, setYukleniyor] = useState(false);
  
  const mesajSonuRef = useRef(null);

  // Giris yap ve Kullanici Kaydet
  const girisYap = async () => {
    if (!telefon) return;
    try {
      await axios.post(`${API}/kullanicilar`, { telefon, ad: telefon });
      setGirisYapildi(true);
    } catch (e) {
      alert("Hata: Backend sunucusu kapalı veya Astra DB bağlantısı kurulamadı. Lütfen .env dosyasını kontrol edin.");
    }
  };

  // Sohbet listesini Astra DB'den çek
  useEffect(() => {
    if (!girisYapildi) return;
    const sohbetleriYukle = async () => {
      try {
        const { data } = await axios.get(`${API}/sohbetler/${telefon}`);
        setSohbetler(data);
      } catch(e) {
        console.error("Sohbet yükleme hatası:", e);
      }
    };
    sohbetleriYukle();
    const interval = setInterval(sohbetleriYukle, 3000); 
    return () => clearInterval(interval);
  }, [girisYapildi, telefon]);

  // Aktif sohbet mesajlarını çek
  useEffect(() => {
    if (!aktivSohbet) return;
    const mesajlariYukle = async () => {
      try {
        const { data } = await axios.get(`${API}/mesajlar/${aktivSohbet.sohbet_id}`);
        setMesajlar(data.reverse()); // En yeni mesaj en altta olması için
        
        // Mesajları okundu olarak işaretle
        await axios.patch(`${API}/mesajlar/${aktivSohbet.sohbet_id}/okundu`, { okuyucu: telefon });
      } catch (e) {
        console.error("Mesaj yükleme hatası:", e);
      }
    };
    mesajlariYukle();
    const interval = setInterval(mesajlariYukle, 2000);
    return () => clearInterval(interval);
  }, [aktivSohbet, telefon]);

  // Mesaj gönder
  const mesajGonder = async (e) => {
    e.preventDefault();
    if (!yeniMesaj.trim() || !aktivSohbet) return;

    try {
      await axios.post(`${API}/mesajlar`, {
        gonderen: telefon,
        alici: aktivSohbet.karsi_telefon,
        icerik: yeniMesaj
      });
      setYeniMesaj('');
    } catch(e) {
      console.error("Mesaj gönderilemedi:", e);
    }
  };

  // Yeni birisiyle sohbet başlat
  const baslatYeniSohbet = async (e) => {
    if (e.key === 'Enter' && yeniSohbetTel.trim()) {
      const s_id = [telefon, yeniSohbetTel].sort().join('_');
      setAktivSohbet({ 
        sohbet_id: s_id, 
        karsi_telefon: yeniSohbetTel, 
        karsi_ad: yeniSohbetTel,
        karsi_avatar: '👤'
      });
      setYeniSohbetTel('');
      setMesajlar([]);
    }
  };

  useEffect(() => {
    mesajSonuRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mesajlar]);

  if (!girisYapildi) {
    return (
      <div className="login-screen">
        <div className="login-logo">
          <svg viewBox="0 0 39.602 39.602" width="60" height="60" fill="var(--wa-green-primary)">
            <path d="M19.801,0C8.865,0,0,8.865,0,19.801c0,3.535,0.929,6.852,2.541,9.756L0,39.602l10.292-2.502 c2.868,1.545,6.13,2.448,9.509,2.448c10.936,0,19.801-8.865,19.801-19.801C39.602,8.865,30.737,0,19.801,0z"/>
          </svg>
        </div>
        <h1>WhatsApp Clone</h1>
        <p>Cassandra (Astra DB) ile Gerçek Zamanlı Mesajlaşma</p>
        <input 
          placeholder="Telefon numaranızı girin (örn: 5301112233)" 
          value={telefon} 
          onChange={e => setTelefon(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && girisYap()}
        />
        <button onClick={girisYap}>Giris Yap</button>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* SIDEBAR */}
      <div className="sidebar">
        <div className="sidebar-header">
          <div className="user-avatar">
            <span style={{color: 'white', fontWeight: 'bold'}}>{telefon[0]?.toUpperCase()}</span>
          </div>
          <div className="header-icons">
            <button className="icon-button"><MessageSquareDiff size={20} /></button>
            <button className="icon-button"><MoreVertical size={20} /></button>
          </div>
        </div>

        <div className="search-container">
          <div className="search-box">
            <Search size={18} className="search-icon" />
            <input 
              placeholder="Yeni sohbet için tel no yazıp Enter'a basın" 
              value={yeniSohbetTel}
              onChange={(e) => setYeniSohbetTel(e.target.value)}
              onKeyDown={baslatYeniSohbet}
            />
          </div>
        </div>

        <div className="chat-list">
          {sohbetler.map(s => (
            <div 
              key={s.sohbet_id} 
              className={`chat-item ${aktivSohbet?.sohbet_id === s.sohbet_id ? 'active' : ''}`}
              onClick={() => setAktivSohbet(s)}
            >
              <div className="user-avatar" style={{fontSize: '1.2rem'}}>
                {s.karsi_avatar || '👤'}
              </div>
              <div className="chat-item-content">
                <div className="chat-item-row1">
                  <div className="chat-item-name">{s.karsi_ad}</div>
                  <div className="chat-item-time">
                    {s.son_mesaj_zamani ? new Date(s.son_mesaj_zamani).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}
                  </div>
                </div>
                <div className="chat-item-row2">
                  <div className="chat-item-message">
                    {s.son_mesaj?.substring(0, 30)}
                    {s.son_mesaj?.length > 30 ? '...' : ''}
                  </div>
                  {s.okunmamis_sayisi > 0 && (
                    <span className="unread-badge">{s.okunmamis_sayisi}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
          {sohbetler.length === 0 && (
            <div style={{padding: '20px', textAlign: 'center', color: 'var(--wa-text-secondary)', fontSize: '0.9rem'}}>
              Henüz bir sohbetiniz yok. Yukarıdan bir numara yazarak başlayın.
            </div>
          )}
        </div>
      </div>

      {/* CHAT WINDOW */}
      {aktivSohbet ? (
        <div className="chat-window">
          <div className="chat-header">
            <div className="chat-header-info">
              <div className="user-avatar" style={{fontSize: '1.2rem'}}>{aktivSohbet.karsi_avatar || '👤'}</div>
              <div className="chat-header-texts">
                <div className="chat-header-name">{aktivSohbet.karsi_ad}</div>
                <div className="chat-header-status">çevrimiçi</div>
              </div>
            </div>
            <div className="header-icons">
               <button className="icon-button"><Phone size={19} /></button>
               <button className="icon-button"><Video size={20} /></button>
               <button className="icon-button"><Search size={20} /></button>
            </div>
          </div>

          <div className="messages-area">
            {mesajlar.map((m) => {
              const isSent = m.gonderen === telefon;
              const time = new Date(m.mesaj_zamani).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
              
              return (
                <div key={m._id} className={`message-wrapper ${isSent ? 'sent' : 'received'}`}>
                  <div className="message-bubble">
                    <div className="message-text">{m.icerik}</div>
                    <div className="message-time-wrapper">
                      <span>{time}</span>
                      {isSent && <CheckCheck size={14} className={m.okundu ? "blue-tick" : "grey-tick"} />}
                    </div>
                  </div>
                </div>
              )
            })}
            <div ref={mesajSonuRef} />
          </div>

          <form className="chat-footer" onSubmit={mesajGonder}>
            <button type="button" className="icon-button"><Smile size={24} /></button>
            <div className="input-container">
              <input 
                placeholder="Mesaj yazın" 
                value={yeniMesaj} 
                onChange={e => setYeniMesaj(e.target.value)}
              />
            </div>
            <button type="submit" className="icon-button">
              {yeniMesaj.trim() ? <Send size={24} /> : <Mic size={24} />}
            </button>
          </form>
        </div>
      ) : (
        <div className="empty-chat">
           <img src="https://i.ibb.co/L5rK5g2/whatsapp-empty.png" style={{width: 250}} alt="WhatsApp" />
           <h2>WhatsApp Web</h2>
           <p>Mesajlaşmak için bir sohbet seçin veya yeni bir numara ile başlatın.</p>
        </div>
      )}
    </div>
  );
}

export default App;
