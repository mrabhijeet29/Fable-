const express = require('express');
const { Twilio } = require('twilio');
const crypto = require('crypto');
const { spawn } = require('child_process');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse incoming requests
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Twilio client
const twilioClient = new Twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// Your Twilio WhatsApp number (from sandbox)
const TWILIO_WHATSAPP_NUMBER = process.env.TWILIO_WHATSAPP_NUMBER;

// Simple in-memory conversation storage (for demo - consider Redis for production)
const conversations = new Map();

// Verify Twilio request signature
function verifyTwilioRequest(req) {
  const twilioSignature = req.headers['x-twilio-signature'];
  if (!twilioSignature) return false;

  // Twilio's verification process
  const url = req.protocol + '://' + req.get('host') + req.originalUrl;
  const params = req.body;

  // Sort parameters alphabetically by key
  const sortedKeys = Object.keys(params).sort();
  let stringToSign = url;

  for (const key of sortedKeys) {
    stringToSign += key + params[key];
  }

  const hmac = crypto.createHmac('sha1', process.env.TWILIO_AUTH_TOKEN);
  hmac.update(stringToSign);
  const digest = hmac.digest('base64');

  return digest === twilioSignature;
}

// Process incoming WhatsApp message
app.post('/whatsapp/webhook', (req, res) => {
  // Verify request is from Twilio
  if (!verifyTwilioRequest(req)) {
    console.warn('Invalid Twilio signature');
    return res.status(403).send('Forbidden');
  }

  const { From, Body, MessageSid } = req.body;

  if (!From || !Body) {
    console.warn('Missing required parameters');
    return res.status(400).send('Bad Request');
  }

  console.log(`Received message from ${From}: ${Body}`);

  // Send immediate acknowledgment to Twilio
  res.setHeader('Content-Type', 'text/xml');
  res.send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');

  // Process message asynchronously
  processWhatsAppMessage(From, Body, MessageSid).catch(console.error);
});

// Process WhatsApp message and get response from Claude Code
async function processWhatsAppMessage(from, body, messageSid) {
  try {
    // Get or create conversation context
    let conversation = conversations.get(from) || {
      messages: [],
      lastActive: Date.now()
    };

    // Add user message to conversation
    conversation.messages.push({ role: 'user', content: body });
    conversation.lastActive = Date.now();

    // Keep only last 10 messages to prevent context overflow
    if (conversation.messages.length > 10) {
      conversation.messages = conversation.messages.slice(-10);
    }

    conversations.set(from, conversation);

    // Prepare prompt for Claude Code
    const prompt = formatConversationForClaude(conversation.messages);

    // Spawn Claude Code process to get response
    const claudeResponse = await spawnClaudeCode(prompt);

    // Add Claude's response to conversation
    conversation.messages.push({ role: 'assistant', content: claudeResponse });
    conversations.set(from, conversation);

    // Send response back to WhatsApp
    await twilioClient.messages.create({
      from: `whatsapp:${TWILIO_WHATSAPP_NUMBER}`,
      to: from,
      body: claudeResponse
    });

    console.log(`Sent response to ${from}: ${claudeResponse.substring(0, 100)}...`);
  } catch (error) {
    console.error(`Error processing message from ${from}:`, error);

    // Send error message to user
    try {
      await twilioClient.messages.create({
        from: `whatsapp:${TWILIO_WHATSAPP_NUMBER}`,
        to: from,
        body: 'Sorry, I encountered an error processing your message. Please try again.'
      });
    } catch (sendError) {
      console.error('Failed to send error message:', sendError);
    }
  }
}

// Format conversation history for Claude Code
function formatConversationForClaude(messages) {
  // Simple format - you can customize this based on your needs
  let prompt = '';

  for (const msg of messages) {
    if (msg.role === 'user') {
      prompt += `Human: ${msg.content}\n`;
    } else if (msg.role === 'assistant') {
      prompt += `Assistant: ${msg.content}\n`;
    }
  }

  prompt += 'Assistant: ';
  return prompt;
}

// Spawn Claude Code process to get response
function spawnClaudeCode(prompt) {
  return new Promise((resolve, reject) => {
    // Use the claude command (assumes it's in PATH)
    // You may need to adjust this path based on your setup
    const claudeProcess = spawn('claude', ['--print', prompt], {
      cwd: process.cwd(),
      env: process.env,
      timeout: 30000 // 30 second timeout
    });

    let output = '';
    let errorOutput = '';

    claudeProcess.stdout.on('data', (data) => {
      output += data.toString();
    });

    claudeProcess.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });

    claudeProcess.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`Claude Code process exited with code ${code}: ${errorOutput}`));
      } else {
        resolve(output.trim());
      }
    });

    claudeProcess.on('error', (err) => {
      reject(new Error(`Failed to spawn Claude Code process: ${err.message}`));
    });
  });
}

// Cleanup old conversations periodically
setInterval(() => {
  const now = Date.now();
  const ONE_HOUR = 60 * 60 * 1000;

  for (const [sender, conversation] of conversations.entries()) {
    if (now - conversation.lastActive > ONE_HOUR) {
      conversations.delete(sender);
      console.log(`Cleaned up conversation for ${sender}`);
    }
  }
}, 15 * 60 * 1000); // Every 15 minutes

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
  console.log(`WhatsApp Bridge server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Webhook URL: http://localhost:${PORT}/whatsapp/webhook`);
});

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Shutting down gracefully...');
  process.exit(0);
});