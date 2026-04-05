const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const { NewMessage } = require('telegram/events');
const input = require('input');
const brain = require('./brain');
require('dotenv').config();

const apiId = parseInt(process.env.TELEGRAM_API_ID);
const apiHash = process.env.TELEGRAM_API_HASH;
const stringSession = new StringSession(process.env.TELEGRAM_SESSION || '');

let client;

const initTelegram = async () => {
    if (!apiId || !apiHash) {
        console.log('⚠️ Skipping Telegram: Please set TELEGRAM_API_ID and TELEGRAM_API_HASH in your backend/.env file');
        return;
    }

    console.log('Initializing Telegram Client...');
    client = new TelegramClient(stringSession, apiId, apiHash, {
        connectionRetries: 5,
    });

    try {
        await client.start({
            phoneNumber: async () => await input.text('📱 Please enter your Telegram phone number (with +country code): '),
            password: async () => await input.text('🔒 Please enter your 2FA password (if none, just press enter): '),
            phoneCode: async () => await input.text('💬 Please enter the login code you just received on Telegram: '),
            onError: (err) => console.log(err),
        });

        console.log('✅ Telegram Client is successfully connected and ready!');
        
        if (!process.env.TELEGRAM_SESSION) {
            console.log('\n--- 🔑 IMPORTANT! SAVED SESSION STRING ---');
            console.log('Add this line to your backend/.env file so you do not have to login again:');
            console.log(`TELEGRAM_SESSION="${client.session.save()}"`);
            console.log('------------------------------------------\n');
        }

        client.addEventHandler(async (event) => {
            const message = event.message;
            if (message && !message.out) {
                // console.log(`[TELEGRAM] Received message: ${message.message}`);
                brain.processTelegramMessage(message, client);
            }
        }, new NewMessage({}));

    } catch (e) {
         console.error('Failed to initialize Telegram:', e);
    }
};

const getTelegramClient = () => client;

module.exports = { initTelegram, getTelegramClient };
