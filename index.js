// ================= IMPORTS =================
const { 
  Client, 
  GatewayIntentBits, 
  REST, 
  Routes, 
  SlashCommandBuilder 
} = require('discord.js');

const { google } = require('googleapis');


// ================= CLIENT SETUP =================
const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const SHEET_ID = process.env.SHEET_ID;


// ================= GOOGLE AUTH =================
const auth = new google.auth.GoogleAuth({
  credentials: JSON.parse(process.env.GOOGLE_CREDS),
  scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
});


// ================= DATA FUNCTIONS =================

// 🏆 Awards
async function getKiaAwards() {
  const sheets = google.sheets({ version: 'v4', auth });

  const [mvp, dpoy, opty] = await Promise.all([
    sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID,
      range: "'KIA Award Ladders'!A2:E4",
    }),
    sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID,
      range: "'KIA Award Ladders'!A9:C11",
    }),
    sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID,
      range: "'KIA Award Ladders'!A16:D18",
    }),
  ]);

  return {
    mvp: mvp.data.values || [],
    dpoy: dpoy.data.values || [],
    opty: opty.data.values || [],
  };
}

// 📊 Tracker
async function getTrackerData() {
  const sheets = google.sheets({ version: 'v4', auth });

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: 'Tracker!A2:B',
  });

  return res.data.values || [];
}

// 📊 Player Stats (NEW)
async function getPlayerStats() {
  const sheets = google.sheets({ version: 'v4', auth });

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: 'Averages!A2:E',
  });

  return res.data.values || [];
}


// ================= COMMAND REGISTRATION =================
const commands = [
  new SlashCommandBuilder()
    .setName('award-races')
    .setDescription('Show all KIA award leaders (Top 3)'),

  new SlashCommandBuilder()
    .setName('gp-tracker')
    .setDescription('Get total games played for a user')
    .addStringOption(option =>
      option.setName('username')
        .setDescription('Enter username EXACTLY as in sheet')
        .setRequired(true)
    ),

  // 🔥 NEW COMMAND
  new SlashCommandBuilder()
    .setName('get-player-stats')
    .setDescription('Get stats for a player')
    .addStringOption(option =>
      option.setName('username')
        .setDescription('Enter username EXACTLY as in sheet')
        .setRequired(true)
    )

].map(cmd => cmd.toJSON());

const rest = new REST({ version: '10' }).setToken(TOKEN);

(async () => {
  try {
    console.log('Registering commands...');
    await rest.put(
      Routes.applicationCommands(CLIENT_ID),
      { body: commands }
    );
    console.log('Commands registered!');
  } catch (error) {
    console.error(error);
  }
})();


// ================= BOT READY =================
client.once('ready', () => {
  console.log('Bot is online');
});


// ================= COMMAND HANDLER =================
client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  // ================= KIA AWARDS =================
  if (interaction.commandName === 'award-races') {
    try {
      const data = await getKiaAwards();

      const medals = ["🥇", "🥈", "🥉"];

      const validMVP  = data.mvp.filter(row => row[0]);
      const validDPOY = data.dpoy.filter(row => row[0]);
      const validOPTY = data.opty.filter(row => row[0]);

      const topMVP  = validMVP.slice(0, 3);
      const topDPOY = validDPOY.slice(0, 3);
      const topOPTY = validOPTY.slice(0, 3);

      let msg = "🏆 **KIA AWARD LEADERS**\n\n";

      // MVP
      if (topMVP.length) {
        msg += "🔥 **MVP**\n";
        topMVP.forEach((row, i) => {
          const line = `${row[0]} — ${row[1]} PPG, ${row[2]} APG, ${row[3]} RPG, ${row[4]} SPG`;
          msg += `${medals[i]} ${i === 0 ? `**${line}**` : line}\n`;
        });
        msg += "\n";
      }

      // DPOY
      if (topDPOY.length) {
        msg += "🛡️ **DPOY**\n";
        topDPOY.forEach((row, i) => {
          msg += `${medals[i]} ${row[0]} — ${row[1]} RPG, ${row[2]} SPG\n`;
        });
        msg += "\n";
      }

      // OPTY
      if (topOPTY.length) {
        msg += "🎯 **OPTY**\n";
        topOPTY.forEach((row, i) => {
          msg += `${medals[i]} ${row[0]} — ${row[1]} PPG, ${row[2]} APG, ${row[3]} RPG\n`;
        });
      }

      await interaction.reply(msg);

    } catch (err) {
      console.error(err);
      await interaction.reply("Error fetching award leaders.");
    }
  }


  // ================= TRACKER =================
  if (interaction.commandName === 'gp-tracker') {
    try {
      const username = interaction.options.getString('username');
      const data = await getTrackerData();

      const player = data.find(
        row => row[0]?.toLowerCase() === username.toLowerCase()
      );

      if (!player) {
        return interaction.reply(`❌ No tracker data found for ${username}`);
      }

      const msg = `📊 **${player[0]}** has played **${player[1]} games**`;
      await interaction.reply(msg);

    } catch (err) {
      console.error(err);
      await interaction.reply("Error fetching tracker data.");
    }
  }


  // ================= PLAYER (NEW) =================
  if (interaction.commandName === 'get-player-stats') {
    try {
      const username = interaction.options.getString('username');
      const data = await getPlayerStats();

      const player = data.find(
        row => row[0]?.toLowerCase() === username.toLowerCase()
      );

      if (!player) {
        return interaction.reply(`❌ No stats found for ${username}`);
      }

      const msg = `📊 **${player[0]}**\n` +
        `${player[1]} PPG, ${player[2]} APG, ${player[3]} RPG, ${player[4]} SPG`;

      await interaction.reply(msg);

    } catch (err) {
      console.error(err);
      await interaction.reply("Error fetching player stats.");
    }
  }

});


// ================= START BOT =================
client.login(TOKEN);