require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const { initWhatsApp } = require('./whatsapp');
const { initTelegram } = require('./telegram');
const { initSheets, logMessageToSheet } = require('./sheets');
const brain = require('./brain');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// 1. Intercept incoming flags from the unified brain and send to Web Dashboard
brain.on('alert', (standardizedMessage) => {
    console.log(`\n🚨 [BRAIN ALERT] Target message identified from ${standardizedMessage.platform}!`);
    io.emit('chatEvent', standardizedMessage);
    
    // Background log to Sheets
    logMessageToSheet(standardizedMessage);
});

// 2. Intercept outgoing replies from the Web Dashboard and funnel them to WA/TG
io.on('connection', (socket) => {
    socket.on('reply', async (payload) => {
        const { originalMessage, replyText } = payload;
        console.log(`\n📤 [REPLY] Routing reply out through ${originalMessage.platform} to ${originalMessage.sender}...`);
        
        try {
            if (originalMessage.platform === 'whatsapp') {
                const waClient = require('./whatsapp').getClient();
                await waClient.sendMessage(originalMessage.rawChatId, replyText);
                console.log(`✅ WhatsApp reply successful!`);
            } else if (originalMessage.platform === 'telegram') {
                const tgClient = require('./telegram').getTelegramClient();
                await tgClient.sendMessage(originalMessage.rawChatId, { message: replyText });
                console.log(`✅ Telegram reply successful!`);
            }
            socket.emit('replySuccess', `Successfully replied to ${originalMessage.sender}!`);
        } catch(e) {
            console.error(`❌ Failed to send reply via ${originalMessage.platform}:`, e.message || e);
            socket.emit('replyError', `Failed to send reply: ${e.message || 'Unknown error'}`);
        }
    });
});

app.get('/status', (req, res) => {
    res.json({ status: 'Running', service: 'Unified Chat Dashboard Backend' });
});

server.listen(PORT, async () => {
    console.log(`Backend server is running on http://localhost:${PORT}`);
    
    // Initialize services
    await initSheets();
    initWhatsApp();
    await initTelegram();
});
