const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const brain = require('./brain');

let client;

const initWhatsApp = () => {
    console.log('Initializing WhatsApp Client...');
    
    // LocalAuth saves the session locally
    client = new Client({
        authStrategy: new LocalAuth(),
        puppeteer: {
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        }
    });

    client.on('qr', (qr) => {
        // Generate and scan this code with your phone
        console.log('\n==================================================');
        console.log('🚨 SCAN THIS QR CODE WITH YOUR WHATSAPP APP 🚨');
        console.log('==================================================\n');
        qrcode.generate(qr, { small: true });
    });

    client.on('ready', () => {
        console.log('WhatsApp Client is successfully connected and ready!');
    });

    client.on('message', async msg => {
        // console.log(`[WHATSAPP] Received message from ${msg.from}: ${msg.body}`);
        brain.processWhatsAppMessage(msg, client);
    });

    client.initialize();
};

const getClient = () => client;

module.exports = { initWhatsApp, getClient };
