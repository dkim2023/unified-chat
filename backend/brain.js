const { EventEmitter } = require('events');

class UnifiedBrain extends EventEmitter {
    constructor() {
        super();
    }

    async processWhatsAppMessage(msg, client) {
        // Is it a group?
        const isGroup = msg.from.endsWith('@g.us');
        
        let isMentioned = false;
        if (msg.body && client.info) {
             const me = client.info.wid._serialized;
             // Check if I was explicitly tagged in the message payload
             isMentioned = msg.mentionedIds && msg.mentionedIds.includes(me);
        }

        const isDM = !isGroup && msg.from.endsWith('@c.us') && !msg.from.includes('status@broadcast');
        
        // Only care about DMs or Mentions (tags)
        if (isDM || (isGroup && isMentioned)) {
            // Default raw IDs as fallbacks
            let senderName = msg.from.split('@')[0];
            let groupName = isGroup ? 'WhatsApp Group' : null;

            try {
                // Fetch the actual saved contact names from your phone!
                if (isGroup) {
                    const chat = await msg.getChat();
                    groupName = chat.name || groupName;
                    
                    if (msg.author) { // who actually sent it in the group
                        const authorContact = await client.getContactById(msg.author);
                        senderName = authorContact.name || authorContact.pushname || msg.author.split('@')[0];
                    }
                } else {
                    const contact = await client.getContactById(msg.from);
                    senderName = contact.name || contact.pushname || msg.from.split('@')[0];
                }
            } catch(e) {
                console.log('Error fetching WA contact names', e.message);
            }

            const standardizedMessage = {
                id: msg.id._serialized,
                rawChatId: msg.from, // Needed for sending replies
                platform: 'whatsapp',
                type: isDM ? 'dm' : 'mention',
                groupName: groupName, 
                sender: senderName, 
                text: msg.body,
                timestamp: msg.timestamp * 1000
            };
            this.emit('alert', standardizedMessage);
        }
    }

    async processTelegramMessage(message, client) {
        const isDM = message.isPrivate;
        const isMentioned = message.mentioned;

        if (isDM || isMentioned) {
            let senderName = "Unknown";
            let groupName = isDM ? null : 'Telegram Group';

            try {
                if (message.peerId) {
                    const entity = await client.getEntity(message.peerId);
                    
                    if (entity.className === 'Channel' || entity.className === 'Chat') {
                        groupName = entity.title || groupName;
                        if (message.fromId) {
                             const sender = await client.getEntity(message.fromId);
                             senderName = sender.firstName ? `${sender.firstName} ${sender.lastName || ''}`.trim() : (sender.username || senderName);
                        }
                    } else if (entity.className === 'User') {
                        senderName = entity.firstName ? `${entity.firstName} ${entity.lastName || ''}`.trim() : (entity.username || senderName);
                    }
                }
            } catch(e) {
                console.log('Error fetching TG entity names', e.message);
            }

            // Safely extract the exact Telegram ID string
            let tgChatId = null;
            if (message.peerId) {
                if (message.peerId.className === 'PeerUser') tgChatId = message.peerId.userId.toString();
                else if (message.peerId.className === 'PeerChat') tgChatId = "-" + message.peerId.chatId.toString();
                else if (message.peerId.className === 'PeerChannel') tgChatId = "-100" + message.peerId.channelId.toString();
                else if (message.chatId) tgChatId = message.chatId.toString();
            }

            const standardizedMessage = {
                id: message.id.toString(),
                rawChatId: tgChatId,
                platform: 'telegram',
                type: isDM ? 'dm' : 'mention',
                groupName: groupName,
                sender: senderName, 
                text: message.message || "[Media]",
                timestamp: message.date * 1000
            };
            this.emit('alert', standardizedMessage);
        }
    }
}

const brain = new UnifiedBrain();

module.exports = brain;
