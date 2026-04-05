const { GoogleSpreadsheet } = require('google-spreadsheet');
const { JWT } = require('google-auth-library');
require('dotenv').config();

let doc;

const initSheets = async () => {
    if (!process.env.GOOGLE_SHEETS_ID) {
        console.log('⚠️ Skipping Google Sheets Tracker: Please set GOOGLE_SHEETS_ID in your backend/.env file');
        return;
    }

    console.log('Initializing Google Sheets connection...');
    try {
        // Load credentials from a local file
        const creds = require('./google-credentials.json');

        // Initialize auth
        const serviceAccountAuth = new JWT({
            email: creds.client_email,
            key: creds.private_key,
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });

        doc = new GoogleSpreadsheet(process.env.GOOGLE_SHEETS_ID, serviceAccountAuth);
        await doc.loadInfo();
        console.log(`✅ Google Sheets Connected: "${doc.title}"`);
        
        // Ensure there is a sheet named "Logs"
        let sheet = doc.sheetsByTitle['Logs'];
        if (!sheet) {
            sheet = await doc.addSheet({ title: 'Logs', headerValues: ['Timestamp', 'Date', 'Time', 'Platform', 'Type', 'Sender', 'Group', 'Message'] });
        }
    } catch (e) {
        console.error('❌ Failed to initialize Google Sheets. Make sure google-credentials.json is correct and you shared the sheet with the service account:', e.message);
    }
};

const logMessageToSheet = async (msg) => {
    if (!doc) return;
    try {
        const sheet = doc.sheetsByTitle['Logs'];
        const dateObj = new Date(msg.timestamp);
        await sheet.addRow({
            Timestamp: msg.timestamp,
            Date: dateObj.toLocaleDateString(),
            Time: dateObj.toLocaleTimeString(),
            Platform: msg.platform,
            Type: msg.type,
            Sender: msg.sender,
            Group: msg.groupName || 'N/A',
            Message: msg.text
        });
        console.log('✅ Backed up successfully to Google Sheets!');
    } catch (e) {
        console.error('❌ Failed to log to Google Sheets:', e.message);
    }
};

module.exports = { initSheets, logMessageToSheet };
