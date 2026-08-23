# 💬 WhatsAppCódigo

Clon de **WhatsApp** donde **NO se usan números de teléfono**. Cada persona se
identifica con un **código único** (`CODE-XXXX-XXXX`) que se genera al crear la cuenta.
Nunca se repite: cada código es aleatorio e irrepetible.

## 🚀 FORMA MÁS FÁCIL (sin instalar nada)

Abre la carpeta **la raíz de la carpeta** y haz **doble clic** en:

> ****`WhatsApp-Codigo.html`****

Se abrirá en tu navegador directamente, sin instalar nada. Ahí puedes:
- Crear tu cuenta y recibir tu **código de persona**.
- Chatear al instante con las personas de ejemplo (Ana, Carlos, Lucía…) que responden solas.
- Pulsar **➕ Añadir por código** para chatear en vivo con un amigo: abre el mismo
  archivo en **otra pestaña/ventana**, crea su cuenta y agréguense por código.
  Los mensajes llegan en tiempo real entre pestañas del mismo navegador.

## 🖥️ FORMA COMPLETA (con servidor, para varios equipos)

Requiere **Node.js 16+** (descárgalo en https://nodejs.org).

**Windows:** haz doble clic en **`Iniciar.bat`** → instala todo y abre el navegador solo.

**macOS/Linux:** en la terminal ejecuta `./iniciar.sh`.

O manualmente:

```bash
cd whatsapp-codigo
npm install
npm start        # abre el navegador en http://localhost:3000 automáticamente
```

Esta versión permite chatear entre **equipos distintos** en la misma red, y guarda los
mensajes en `data.json`.

## 🔐 Sobre los códigos

- Cada cuenta recibe un código `CODE-XXXX-XXXX` **aleatorio y único** (el servidor
  comprueba que no exista ya antes de asignarlo).
- Formato con **más de un billón de combinaciones**: es prácticamente imposible que a
  otra persona le toque un código que tú ya tienes.
- Se usa el término **"código de persona"** en toda la interfaz, en vez de número de
  teléfono. Agregar a alguien por su código funciona igual que agregar un número.

## 🗂️ Estructura

```
whatsapp-codigo/
├── WhatsApp-Codigo.html   # versión de UN SOLO ARCHIVO (abre con doble clic)
├── Iniciar.bat            # lanzador Windows
├── iniciar.sh             # lanzador macOS/Linux
├── server.js              # servidor Express + Socket.IO (para varios equipos)
├── package.json
└── public/
    ├── index.html
    ├── css/style.css
    └── js/app.js
```