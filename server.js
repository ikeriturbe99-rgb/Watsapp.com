/**
 * WhatsAppCódigo — Clon de WhatsApp sin números de teléfono.
 * Los usuarios se identifican con un CÓDIGO único generado al registrarse.
 * (Ej.: CODE-7F3M-92K). No se usa ningún número de teléfono.
 */
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

/* ------------------------------------------------------------------ */
/*  Almacenamiento persistente (data.json)                             */
/* ------------------------------------------------------------------ */
let db = { users: [], chats: [], messages: [] };

function save() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}
function load() {
  try {
    if (fs.existsSync(DATA_FILE)) db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (e) {
    console.error('No se pudo cargar data.json:', e.message);
  }
}
load();

/* ------------------------------------------------------------------ */
/*  Utilidades                                                         */
/* ------------------------------------------------------------------ */
const uid = () => crypto.randomUUID();

// Genera un código único de identidad: CODE-XXXX-XXXX (sin caracteres confusos)
function generarCodigo() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rnd = (n) => Array.from({ length: n }, () => chars[crypto.randomInt(chars.length)]).join('');
  let code;
  do {
    code = `CODE-${rnd(4)}-${rnd(4)}`;
  } while (db.users.some(u => u.code === code));
  return code;
}

const usuarioPorId = (id) => db.users.find(u => u.id === id);
const usuarioPorCode = (code) => db.users.find(u => u.code.toLowerCase() === String(code).toLowerCase());
const usuarioPorNombre = (nombre) => db.users.find(u => u.nombre.toLowerCase() === String(nombre).toLowerCase());
const chatPorId = (id) => db.chats.find(c => c.id === id);

function chatEntre(a, b) {
  return db.chats.find(c => !c.isGroup && c.miembros.length === 2 &&
    c.miembros.includes(a) && c.miembros.includes(b));
}

const mensajesDeChat = (chatId) =>
  db.messages.filter(m => m.chatId === chatId).sort((x, y) => x.ts - y.ts);

function resumenTexto(tipo, contenido) {
  if (tipo === 'imagen') return '📷 Foto';
  if (tipo === 'audio') return '🎤 Audio';
  if (tipo === 'archivo') return '📎 Archivo';
  if (tipo === 'sistema') return contenido.texto || '';
  return contenido;
}

function crearMensaje(chatId, autorId, tipo, contenido) {
  const msg = {
    id: uid(), chatId, autorId, tipo, contenido,
    ts: Date.now(), leido: { [autorId]: true },
  };
  db.messages.push(msg);
  const chat = chatPorId(chatId);
  if (chat) chat.ultimoMsg = { texto: resumenTexto(tipo, contenido), ts: msg.ts, autorId };
  save();
  return msg;
}

function publico(u) {
  return {
    id: u.id, nombre: u.nombre, code: u.code, online: u.online,
    avatarColor: u.avatarColor, avatarInicial: u.avatarInicial, createdAt: u.createdAt,
  };
}

/* ------------------------------------------------------------------ */
/*  API REST                                                           */
/* ------------------------------------------------------------------ */

// Registro: nombre + contraseña -> se asigna un CÓDIGO único
app.post('/api/register', (req, res) => {
  const { nombre, password } = req.body || {};
  if (!nombre || !password) return res.status(400).json({ error: 'Nombre y contraseña son obligatorios.' });
  if (String(nombre).trim().length < 2) return res.status(400).json({ error: 'El nombre debe tener al menos 2 caracteres.' });
  if (password.length < 4) return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres.' });
  if (usuarioPorNombre(nombre)) return res.status(400).json({ error: 'Ese nombre ya está en uso.' });

  const user = {
    id: uid(), nombre: nombre.trim(), code: generarCodigo(),
    password: bcrypt.hashSync(password, 10),
    online: false,
    avatarColor: '#25D366', avatarInicial: String(nombre).trim()[0].toUpperCase(),
    createdAt: Date.now(),
  };
  db.users.push(user);
  save();
  res.json({ ok: true, user: publico(user) });
});

// Login por NOMBRE o CÓDIGO + contraseña
app.post('/api/login', (req, res) => {
  const { ident, password } = req.body || {};
  if (!ident || !password) return res.status(400).json({ error: 'Escribe tu nombre/código y tu contraseña.' });
  const user = usuarioPorCode(ident) || usuarioPorNombre(ident);
  if (!user) return res.status(404).json({ error: 'No encontramos ese nombre/código.' });
  if (!bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: 'Contraseña incorrecta.' });
  res.json({ ok: true, user: publico(user) });
});

// Buscar usuarios por nombre o código
app.get('/api/users/search', (req, res) => {
  const q = (req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const lower = q.toLowerCase();
  const found = db.users.filter(u =>
    u.nombre.toLowerCase().includes(lower) || u.code.toLowerCase().includes(lower)
  ).slice(0, 10).map(publico);
  res.json(found);
});

// Crear u obtener chat 1-a-1
app.post('/api/chat', (req, res) => {
  const { userId, otherId } = req.body || {};
  if (!userId || !otherId) return res.status(400).json({ error: 'Faltan datos.' });
  if (userId === otherId) return res.status(400).json({ error: 'No puedes chatear contigo mismo.' });
  let chat = chatEntre(userId, otherId);
  if (!chat) {
    chat = { id: uid(), isM: false, isGroup: false, miembros: [userId, otherId], creado: Date.now(), ultimoMsg: null };
    db.chats.push(chat);
    save();
  }
  res.json({ ok: true, chatId: chat.id });
});

// Historial de un chat
app.get('/api/messages/:chatId', (req, res) => {
  const chat = chatPorId(req.params.chatId);
  if (!chat) return res.status(404).json({ error: 'Chat no encontrado.' });
  res.json({ ok: true, messages: mensajesDeChat(chat.id) });
});

// Contactos / chats del usuario
app.get('/api/chats/:userId', (req, res) => {
  const userId = req.params.userId;
  const chats = db.chats.filter(c => c.miembros.includes(userId));
  const data = chats.map(c => {
    const otroId = c.miembros.find(m => m !== userId);
    const otro = usuarioPorId(otroId);
    const msgs = mensajesDeChat(c.id);
    return {
      id: c.id,
      otro: otro ? publico(otro) : null,
      ultimoMsg: c.ultimoMsg || null,
      mensajes: msgs,
      noLeidos: msgs.filter(m => m.autorId !== userId && !m.leido[userId]).length,
    };
  });
  res.json({ ok: true, chats: data });
});

/* ------------------------------------------------------------------ */
/*  Socket.IO (tiempo real)                                            */
/* ------------------------------------------------------------------ */
io.on('connection', (socket) => {
  let userId = null;

  socket.on('registrar', (id) => {
    userId = id;
    socket.join(`user:${id}`);
    const u = usuarioPorId(id);
    if (!u) return;
    u.online = true;
    u.socketId = socket.id;
    save();
    // Avisar a sus contactos que está en línea
    db.chats.forEach(c => {
      if (c.miembros.includes(id)) {
        const other = c.miembros.find(m => m !== id);
        io.to(`user:${other}`).emit('estado', { userId: id, online: true });
      }
    });
  });

  socket.on('enviar', (payload) => {
    const { chatId, tipo, contenido } = payload || {};
    const chat = chatPorId(chatId);
    if (!chat || !userId || !chat.miembros.includes(userId)) return;
    const msg = crearMensaje(chatId, userId, tipo, contenido);
    chat.miembros.forEach(m => io.to(`user:${m}`).emit('mensaje', { chatId, msg }));
  });

  socket.on('leido', (payload) => {
    const { chatId, mensajeId, userId: lector } = payload || {};
    const msg = db.messages.find(m => m.id === mensajeId && m.chatId === chatId);
    if (!msg) return;
    msg.leido[lector] = true;
    save();
    chatPorId(chatId).miembros.forEach(m =>
      io.to(`user:${m}`).emit('marcar-leido', { chatId, mensajeId, userId: lector }));
  });

  socket.on('escribiendo', (payload) => {
    const { chatId } = payload || {};
    const chat = chatPorId(chatId);
    if (!chat) return;
    chat.miembros.forEach(m => {
      if (m !== userId) io.to(`user:${m}`).emit('escribiendo', { chatId, userId });
    });
  });

  socket.on('disconnect', () => {
    if (!userId) return;
    const u = usuarioPorId(userId);
    if (u) { u.online = false; u.socketId = null; save(); }
    db.chats.forEach(c => {
      if (c.miembros.includes(userId)) {
        const other = c.miembros.find(m => m !== userId);
        io.to(`user:${other}`).emit('estado', { userId, online: false });
      }
    });
  });
});

server.listen(PORT, () => {
  console.log(`✅ WhatsAppCódigo corriendo en http://localhost:${PORT}`);
  console.log(`   (Nada de números de teléfono: solo códigos únicos)`);
  if (process.env.NO_OPEN !== '1') abrirNavegador(`http://localhost:${PORT}`);
});

// Abre el navegador automáticamente al iniciar (para que solo sea "doble clic")
function abrirNavegador(url) {
  const { exec } = require('child_process');
  const cmd =
    process.platform === 'win32' ? `start "" "${url}"` :
    process.platform === 'darwin' ? `open "${url}"` :
    `xdg-open "${url}"`;
  setTimeout(() => exec(cmd, () => {}), 600);
}