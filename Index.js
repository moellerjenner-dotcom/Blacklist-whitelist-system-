const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder } = require('discord.js');
const fetch = require('node-fetch');
const config = require('./config.json');

const client = new Client({ 
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ] 
});

// JSONBin functions
async function getData() {
  try {
    const response = await fetch(`https://api.jsonbin.io/v3/b/${config.jsonbinId}/latest`, {
      headers: { 'X-Master-Key': config.jsonbinKey }
    });
    const data = await response.json();
    return data.record;
  } catch (error) {
    console.error('Error fetching:', error);
    return null;
  }
}

async function updateData(newData) {
  try {
    const response = await fetch(`https://api.jsonbin.io/v3/b/${config.jsonbinId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Master-Key': config.jsonbinKey
      },
      body: JSON.stringify(newData)
    });
    return await response.json();
  } catch (error) {
    console.error('Error updating:', error);
    return null;
  }
}

// Slash commands
const commands = [
  new SlashCommandBuilder()
    .setName('whitelist')
    .setDescription('Add Roblox player to whitelist')
    .addStringOption(option => 
      option.setName('userid')
        .setDescription('Roblox User ID')
        .setRequired(true)),
  new SlashCommandBuilder()
    .setName('blacklist')
    .setDescription('Add Roblox player to blacklist')
    .addStringOption(option => 
      option.setName('userid')
        .setDescription('Roblox User ID')
        .setRequired(true)),
  new SlashCommandBuilder()
    .setName('remove')
    .setDescription('Remove player from both lists')
    .addStringOption(option => 
      option.setName('userid')
        .setDescription('Roblox User ID')
        .setRequired(true)),
  new SlashCommandBuilder()
    .setName('check')
    .setDescription('Check player status')
    .addStringOption(option => 
      option.setName('userid')
        .setDescription('Roblox User ID')
        .setRequired(true)),
  new SlashCommandBuilder()
    .setName('list')
    .setDescription('Show all whitelisted/blacklisted players'),
  new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show commands')
];

// Register commands
const rest = new REST({ version: '10' }).setToken(config.token);

(async () => {
  try {
    console.log('Registering commands...');
    await rest.put(
      Routes.applicationGuildCommands(config.clientId, config.guildId),
      { body: commands.map(cmd => cmd.toJSON()) }
    );
    console.log('Commands registered!');
  } catch (error) {
    console.error(error);
  }
})();

// Handle commands
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isCommand()) return;

  const { commandName, options } = interaction;
  await interaction.deferReply({ ephemeral: true });

  try {
    if (commandName === 'whitelist') {
      const userId = options.getString('userid');
      if (!/^\d+$/.test(userId)) {
        return interaction.editReply('❌ Invalid ID! Numbers only.');
      }
      const data = await getData();
      if (!data) return interaction.editReply('❌ Database error');
      
      if (!data.whitelist.includes(userId)) {
        data.whitelist.push(userId);
        data.blacklist = data.blacklist.filter(id => id !== userId);
        await updateData(data);
        await interaction.editReply(`✅ User ${userId} whitelisted!`);
      } else {
        await interaction.editReply(`⚠️ User ${userId} already whitelisted`);
      }
    }
    
    else if (commandName === 'blacklist') {
      const userId = options.getString('userid');
      if (!/^\d+$/.test(userId)) {
        return interaction.editReply('❌ Invalid ID! Numbers only.');
      }
      const data = await getData();
      if (!data) return interaction.editReply('❌ Database error');
      
      if (!data.blacklist.includes(userId)) {
        data.blacklist.push(userId);
        data.whitelist = data.whitelist.filter(id => id !== userId);
        await updateData(data);
        await interaction.editReply(`✅ User ${userId} blacklisted!`);
      } else {
        await interaction.editReply(`⚠️ User ${userId} already blacklisted`);
      }
    }
    
    else if (commandName === 'remove') {
      const userId = options.getString('userid');
      const data = await getData();
      if (!data) return interaction.editReply('❌ Database error');
      
      data.whitelist = data.whitelist.filter(id => id !== userId);
      data.blacklist = data.blacklist.filter(id => id !== userId);
      await updateData(data);
      await interaction.editReply(`✅ User ${userId} removed from all lists`);
    }
    
    else if (commandName === 'check') {
      const userId = options.getString('userid');
      const data = await getData();
      if (!data) return interaction.editReply('❌ Database error');
      
      if (data.whitelist.includes(userId)) {
        await interaction.editReply(`✅ User ${userId} is **whitelisted**`);
      } else if (data.blacklist.includes(userId)) {
        await interaction.editReply(`❌ User ${userId} is **blacklisted**`);
      } else {
        await interaction.editReply(`❓ User ${userId} is not on any list`);
      }
    }
    
    else if (commandName === 'list') {
      const data = await getData();
      if (!data) return interaction.editReply('❌ Database error');
      
      let response = '**📋 Current Lists:**\n\n**✅ Whitelisted:**\n';
      response += data.whitelist.length > 0 ? data.whitelist.map(id => `• ${id}`).join('\n') : '• None';
      response += '\n\n**❌ Blacklisted:**\n';
      response += data.blacklist.length > 0 ? data.blacklist.map(id => `• ${id}`).join('\n') : '• None';
      
      await interaction.editReply(response);
    }
    
    else if (commandName === 'help') {
      await interaction.editReply('**Commands:**\n/whitelist [id]\n/blacklist [id]\n/remove [id]\n/check [id]\n/list');
    }
    
  } catch (error) {
    console.error(error);
    await interaction.editReply('❌ Error processing command');
  }
});

client.once('ready', () => {
  console.log(`✅ Bot online as ${client.user.tag}!`);
});

client.login(config.token);
