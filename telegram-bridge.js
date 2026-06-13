const express = require('express');
const { Telegraf } = require('telegraf');
const { spawn } = require('child_process');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON
app.use(express.json());

// Initialize Telegraf bot
const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

// Simple in-memory conversation storage (for demo - consider Redis for production)
const conversations = new Map();

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), bot: process.env.TELEGRAM_BOT_USERNAME });
});

// Start Express server
app.listen(PORT, () => {
  console.log(`Telegram Bridge server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Bot: @${process.env.TELEGRAM_BOT_USERNAME}`);
});

// Handle graceful shutdown
process.once('SIGINT', () => {
  console.log('Shutting down gracefully...');
  bot.stop();
  process.exit(0);
});
process.once('SIGTERM', () => {
  console.log('Shutting down gracefully...');
  bot.stop();
  process.exit(0);
});

// Format conversation history for Claude Code
function formatConversationForClaude(messages) {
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

// Handle start command
bot.start(async (ctx) => {
  try {
    const { from } = ctx.message;
    const userName = from.first_name || 'User';
    console.log(`/start command from ${userName}`);
    await ctx.reply(`Hello! I'm Abhijeet Mac, your AI assistant powered by Claude Code. How can I help you today?`);
  } catch (error) {
    console.error('Error in start handler:', error);
    await ctx.reply('Sorry, there was an error processing your request.');
  }
});

// Handle help command
bot.help(async (ctx) => {
  try {
    await ctx.reply(`
Available commands:
/start - Start the bot
/help - Show this help message

Just send me any message and I'll respond using Claude AI!
    `);
  } catch (error) {
    console.error('Error in handler:', error);
    await ctx.reply('Sorry, there was an error processing your request.');
  }
});

// Handle incoming messages
bot.on('text', async (ctx) => {
  try {
    const { from, text } = ctx.message;
    const userId = from.id.toString();
    const userName = from.first_name || 'User';

    console.log(`Received message from ${userName} (${userId}): ${text}`);

    // Get or create conversation context
    let conversation = conversations.get(userId) || {
      messages: [],
      lastActive: Date.now(),
      userName: userName
    };

    // Add user message to conversation
    conversation.messages.push({ role: 'user', content: text });
    conversation.lastActive = Date.now();
    conversation.userName = userName;

    // Keep only last 10 messages to prevent context overflow
    if (conversation.messages.length > 10) {
      conversation.messages = conversation.messages.slice(-10);
    }

    conversations.set(userId, conversation);

    // Prepare prompt for Claude Code
    const prompt = formatConversationForClaude(conversation.messages);

    // Send "typing..." action
    await ctx.telegram.sendChatAction(userId, 'typing');

    // Spawn Claude Code process to get response
    const claudeResponse = await spawnClaudeCode(prompt);

    // Add Claude's response to conversation
    conversation.messages.push({ role: 'assistant', content: claudeResponse });
    conversations.set(userId, conversation);

    // Send response back to Telegram
    await ctx.reply(claudeResponse);

    console.log(`Sent response to ${userName}: ${claudeResponse.substring(0, 100)}...`);
  } catch (error) {
    console.error(`Error processing message:`, error);

    // Send error message to user
    try {
      await ctx.reply('Sorry, I encountered an error processing your message. Please try again.');
    } catch (sendError) {
      console.error('Failed to send error message:', sendError);
    }
  }
});

// Cleanup old conversations periodically
setInterval(() => {
  const now = Date.now();
  const ONE_HOUR = 60 * 60 * 1000;

  for (const [userId, conversation] of conversations.entries()) {
    if (now - conversation.lastActive > ONE_HOUR) {
      conversations.delete(userId);
      console.log(`Cleaned up conversation for ${conversation.userName} (${userId})`);
    }
  }
}, 15 * 60 * 1000); // Every 15 minutes

// Start polling for updates
console.log('Starting Telegram bot polling...');
bot.startPolling()
  .then(() => {
    console.log('Telegram bot polling started successfully!');
  })
  .catch((err) => {
    console.error('Failed to start Telegram bot polling:', err);
    process.exit(1);
  });