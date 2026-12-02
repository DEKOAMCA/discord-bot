
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ChannelType,
  PermissionFlagsBits,
  AuditLogEvent,
  Events,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  SlashCommandBuilder,
  REST,
  Routes
} = require("discord.js");

const fs = require("node:fs");
const path = require("node:path");

// ==========================================
// AVENIX SERVICE - CONFIG
// ==========================================

const CONFIG = {
  color: 0x9410d1,
  guildId: "1572968882426220576",

  welcomeChannel: "1572968883281993869",
  welcomeBanner: "https://media.galaxybot.app/server/1572968882426220576/a2c478a5-20ca-4424-9bb1-8b250666a3a4.png",

  ticketPanelChannel: "1572968883793432611",
  ticketBanner: "https://cdn.discordapp.com/attachments/1573860865868824647/1577312074147561594/1CA31AF0-D053-414E-B2A2-52EFA4613597.png?ex=6b1019d7&is=6b0ec857&hm=8a69cc8d0987eb5353a93042fd6fcc5aed32f6ae106ae53526774bdd909ecf25",
  ticketLogChannel: "1573851855979544586",
  teamRole: "1573762731713237042",

  verifyChannel: "1572968883281993871",
  verifyRole: "1572968882426220578",

  suggestionChannel: "1577694728089112748",

  moderatorRole: "1577698534881239150",
  modLogChannel: "1577791311296209087"
};

// ==========================================
// TICKET KATEGORIEN
// ==========================================

const TICKET_CATEGORIES = {
  partner: {
    label: "Partner Ticket",
    emoji: "🤝",
    description: "Partnerschaft anfragen",
    categoryId: "1572968884120592432",
    message: "Beschreibe bitte deine Partnerschaftsanfrage."
  },
  support: {
    label: "Support Ticket",
    emoji: "🛠️",
    description: "Hilfe und Support",
    categoryId: "1572968884120592433",
    message: "Beschreibe bitte dein Problem."
  },
  order: {
    label: "Bestellung",
    emoji: "🛒",
    description: "Eine Bestellung aufgeben",
    categoryId: "1572968884250746951",
    message: "Beschreibe bitte deine Bestellung."
  },
  team: {
    label: "Team Bewerbung",
    emoji: "👥",
    description: "Bewirb dich bei unserem Team",
    categoryId: "1572968884389154847",
    message: "Schreibe bitte etwas über dich und deine Bewerbung."
  },
  other: {
    label: "Sonstiges",
    emoji: "📩",
    description: "Weitere Anliegen",
    categoryId: "1572968884250746955",
    message: "Beschreibe bitte dein Anliegen."
  }
};

// ==========================================
// DATEIEN
// ==========================================

const VOTE_FILE = path.join(__dirname, "avenix-votes.json");
const WARN_FILE = path.join(__dirname, "avenix-warnings.json");

function loadJson(file) {
  try {
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, "{}");
    }
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    console.error("Dateifehler:", file, error);
    return {};
  }
}

function saveJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

let suggestionVotes = loadJson(VOTE_FILE);
let warnings = loadJson(WARN_FILE);
let suggestionLanguage = "de";

// ==========================================
// CLIENT
// ==========================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration
  ]
});

// ==========================================
// HILFSFUNKTIONEN
// ==========================================

function makeEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(CONFIG.color)
    .setTitle(title)
    .setDescription(description)
    .setTimestamp();
}

function hasModeratorRole(member) {
  if (!member) return false;

  return (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.roles.cache.has(CONFIG.moderatorRole) ||
    member.id === member.guild.ownerId
  );
}

async function sendModLog(guild, title, description) {
  try {
    const channel = await guild.channels.fetch(CONFIG.modLogChannel);
    if (!channel || !channel.isTextBased()) return;

    await channel.send({
      embeds: [makeEmbed(title, description)]
    });
  } catch (error) {
    console.error("Moderationslog konnte nicht gesendet werden:", error);
  }
}

async function sendTicketLog(guild, title, description) {
  try {
    const channel = await guild.channels.fetch(CONFIG.ticketLogChannel);
    if (!channel || !channel.isTextBased()) return;

    await channel.send({
      embeds: [makeEmbed(title, description)]
    });
  } catch (error) {
    console.error("Ticketlog konnte nicht gesendet werden:", error);
  }
}

async function ensurePanel(channelId, title, embed, components = []) {
  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel || !channel.isTextBased()) return;

    const messages = await channel.messages.fetch({ limit: 100 });

    const existing = messages.find(message =>
      message.author.id === client.user.id &&
      message.embeds.some(item => item.title === title)
    );

    if (existing) {
      await existing.edit({ embeds: [embed], components });
    } else {
      await channel.send({ embeds: [embed], components });
    }
  } catch (error) {
    console.error("Panel konnte nicht erstellt werden:", title, error);
  }
}

function getTicketCategoryName(key) {
  return TICKET_CATEGORIES[key]?.label || "Ticket";
}

function canModerateTarget(moderator, target, botMember) {
  if (!moderator || !target || !botMember) return "Fehlende Serverdaten.";

  if (target.id === moderator.id) {
    return "Du kannst diese Aktion nicht gegen dich selbst ausführen.";
  }

  if (target.id === moderator.guild.ownerId) {
    return "Der Serverbesitzer kann nicht moderiert werden.";
  }

  if (target.id === client.user.id) {
    return "Ich kann diese Aktion nicht gegen mich selbst ausführen.";
  }

  if (
    moderator.id !== moderator.guild.ownerId &&
    moderator.roles.highest.comparePositionTo(target.roles.highest) <= 0
  ) {
    return "Deine höchste Rolle muss über der Rolle des Mitglieds stehen.";
  }

  if (
    botMember.id !== moderator.guild.ownerId &&
    botMember.roles.highest.comparePositionTo(target.roles.highest) <= 0
  ) {
    return "Meine höchste Rolle muss über der Rolle des Mitglieds stehen.";
  }

  return null;
}

// ==========================================
// WELCOME SYSTEM
// ==========================================

client.on(Events.GuildMemberAdd, async member => {
  try {
    const channel = await member.guild.channels.fetch(CONFIG.welcomeChannel);
    if (!channel || !channel.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(CONFIG.color)
      .setTitle("Willkommen bei AVENIX Service!")
      .setDescription(
        `Hey ${member}, willkommen auf unserem Server!\n\n` +
        `Du bist unser **${member.guild.memberCount}. Mitglied**.\n\n` +
        `Wir wünschen dir viel Spaß!`
      )
      .setThumbnail(member.user.displayAvatarURL())
      .setImage(CONFIG.welcomeBanner)
      .setFooter({ text: "AVENIX Service" })
      .setTimestamp();

    await channel.send({ embeds: [embed] });
  } catch (error) {
    console.error("Welcome-System Fehler:", error);
  }
});

// ==========================================
// TICKET SYSTEM
// ==========================================

async function createTicketPanel() {
  const embed = new EmbedBuilder()
    .setColor(CONFIG.color)
    .setTitle("AVENIX | Ticket System")
    .setDescription(
      "Willkommen im Ticket-System von AVENIX Service!\n\n" +
      "Wähle unten eine Kategorie aus, um ein Ticket zu eröffnen.\n\n" +
      "Unser Team wird sich schnellstmöglich um dein Anliegen kümmern."
    )
    .setImage(CONFIG.ticketBanner)
    .setFooter({ text: "AVENIX Service | Ticket System" });

  const menu = new StringSelectMenuBuilder()
    .setCustomId("avenix_ticket_select")
    .setPlaceholder("Wähle eine Ticket-Kategorie")
    .addOptions(
      Object.entries(TICKET_CATEGORIES).map(([key, category]) => ({
        label: category.label,
        description: category.description,
        value: key,
        emoji: category.emoji
      }))
    );

  await ensurePanel(
    CONFIG.ticketPanelChannel,
    "AVENIX | Ticket System",
    embed,
    [new ActionRowBuilder().addComponents(menu)]
  );
}

async function createTicket(interaction, categoryKey) {
  const category = TICKET_CATEGORIES[categoryKey];

  if (!category) {
    return interaction.reply({
      content: "Diese Ticket-Kategorie existiert nicht.",
      ephemeral: true
    });
  }

  await interaction.deferReply({ ephemeral: true });

  const guild = interaction.guild;

  const existing = guild.channels.cache.find(channel =>
    channel.type === ChannelType.GuildText &&
    channel.topic === `AVENIX-TICKET-${interaction.user.id}`
  );

  if (existing) {
    return interaction.editReply({
      content: `Du hast bereits ein offenes Ticket: ${existing}`
    });
  }

  try {
    const ticketChannel = await guild.channels.create({
      name: `ticket-${interaction.user.username}`
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "")
        .slice(0, 80),
      type: ChannelType.GuildText,
      parent: category.categoryId,
      topic: `AVENIX-TICKET-${interaction.user.id}`,
      permissionOverwrites: [
        {
          id: guild.roles.everyone.id,
          deny: [PermissionFlagsBits.ViewChannel]
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles
          ]
        },
        {
          id: CONFIG.teamRole,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageMessages
          ]
        },
        {
          id: client.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.ReadMessageHistory
          ]
        }
      ]
    });

    const embed = makeEmbed(
      `AVENIX | ${category.label}`,
      `Hallo ${interaction.user}!\n\n${category.message}\n\n` +
      "Unser Team wird sich bald bei dir melden."
    );

    const closeButton = new ButtonBuilder()
      .setCustomId("avenix_ticket_close")
      .setLabel("Ticket schließen")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger);

    await ticketChannel.send({
      content: `${interaction.user} <@&${CONFIG.teamRole}>`,
      embeds: [embed],
      components: [
        new ActionRowBuilder().addComponents(closeButton)
      ]
    });

    await sendTicketLog(
      guild,
      "Ticket erstellt",
      `**Mitglied:** ${interaction.user}\n` +
      `**Kategorie:** ${category.label}\n` +
      `**Ticket:** ${ticketChannel}`
    );

    await interaction.editReply({
      content: `Dein Ticket wurde erstellt: ${ticketChannel}`
    });
  } catch (error) {
    console.error("Ticket-Erstellung Fehler:", error);
    await interaction.editReply({
      content: "Das Ticket konnte nicht erstellt werden. Bitte überprüfe die Bot-Berechtigungen und die Kategorie-IDs."
    });
  }
}

async function closeTicket(interaction) {
  const channel = interaction.channel;

  if (!channel.topic?.startsWith("AVENIX-TICKET-")) {
    return interaction.reply({
      content: "Dieser Kanal ist kein AVENIX-Ticket.",
      ephemeral: true
    });
  }

  if (
    !hasModeratorRole(interaction.member) &&
    !channel.permissionsFor(interaction.user).has(PermissionFlagsBits.ManageChannels)
  ) {
    return interaction.reply({
      content: "Du darfst dieses Ticket nicht schließen.",
      ephemeral: true
    });
  }

  await interaction.reply({
    content: "Dieses Ticket wird in 5 Sekunden geschlossen."
  });

  await sendTicketLog(
    interaction.guild,
    "Ticket geschlossen",
    `**Kanal:** ${channel.name}\n**Geschlossen von:** ${interaction.user}`
  );

  setTimeout(async () => {
    try {
      await channel.delete("AVENIX Ticket geschlossen");
    } catch (error) {
      console.error("Ticket konnte nicht gelöscht werden:", error);
    }
  }, 5000);
}

// ==========================================
// VERIFY SYSTEM
// ==========================================

function createVerifyEmbed(language = "de") {
  if (language === "en") {
    return new EmbedBuilder()
      .setColor(CONFIG.color)
      .setTitle("AVENIX | Verification")
      .setDescription(
        "Welcome to AVENIX Service!\n\n" +
        "Please click the button below to verify yourself and gain access to the server."
      )
      .setFooter({ text: "AVENIX Service | Verification" });
  }

  return new EmbedBuilder()
    .setColor(CONFIG.color)
    .setTitle("AVENIX | Verifizierung")
    .setDescription(
      "Willkommen bei AVENIX Service!\n\n" +
      "Klicke auf den Verifizieren-Button, um dich freizuschalten und Zugriff auf den Server zu erhalten."
    )
    .setFooter({ text: "AVENIX Service | Verifizierung" });
}

function createVerifyButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("avenix_verify")
      .setLabel("Verifizieren")
      .setEmoji("✅")
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId("avenix_language_en")
      .setLabel("English")
      .setEmoji("🇬🇧")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId("avenix_language_de")
      .setLabel("Deutsch")
      .setEmoji("🇩🇪")
      .setStyle(ButtonStyle.Secondary)
  );
}

async function createVerifyPanel() {
  await ensurePanel(
    CONFIG.verifyChannel,
    "AVENIX | Verifizierung",
    createVerifyEmbed("de"),
    [createVerifyButtons()]
  );
}

async function verifyMember(interaction) {
  const role = await interaction.guild.roles.fetch(CONFIG.verifyRole);

  if (!role) {
    return interaction.reply({
      content: "Die Verifizierungsrolle wurde nicht gefunden.",
      ephemeral: true
    });
  }

  if (interaction.member.roles.cache.has(role.id)) {
    return interaction.reply({
      content: "Du bist bereits verifiziert!",
      ephemeral: true
    });
  }

  try {
    await interaction.member.roles.add(role);

    await interaction.reply({
      content: "Du wurdest erfolgreich verifiziert!",
      ephemeral: true
    });
  } catch (error) {
    console.error("Verify Fehler:", error);
    await interaction.reply({
      content: "Die Rolle konnte nicht vergeben werden. Bitte überprüfe die Bot-Berechtigungen und Rollenposition.",
      ephemeral: true
    });
  }
}

// ==========================================
// SUGGESTION SYSTEM
// ==========================================

async function createSuggestionPanel() {
  const embed = makeEmbed(
    "AVENIX | Vorschläge",
    "Du hast eine Idee oder einen Verbesserungsvorschlag?\n\n" +
    "Klicke auf den Button und teile deine Idee mit uns!"
  );

  const button = new ButtonBuilder()
    .setCustomId("avenix_suggestion_create")
    .setLabel("Vorschlag erstellen")
    .setEmoji("💡")
    .setStyle(ButtonStyle.Primary);

  await ensurePanel(
    CONFIG.suggestionChannel,
    "AVENIX | Vorschläge",
    embed,
    [new ActionRowBuilder().addComponents(button)]
  );
}

function createSuggestionEmbed(data) {
  return new EmbedBuilder()
    .setColor(CONFIG.color)
    .setTitle("💡 Neuer Vorschlag")
    .setDescription(data.text)
    .addFields(
      { name: "Von", value: `<@${data.userId}>`, inline: true },
      { name: "👍 Dafür", value: String(data.up.length), inline: true },
      { name: "👎 Dagegen", value: String(data.down.length), inline: true }
    )
    .setFooter({ text: "AVENIX Service | Vorschläge" })
    .setTimestamp();
}

async function submitSuggestion(interaction) {
  const text = interaction.fields.getTextInputValue("avenix_suggestion_text");

  const channel = await interaction.guild.channels.fetch(
    CONFIG.suggestionChannel
  );

  if (!channel || !channel.isTextBased()) {
    return interaction.reply({
      content: "Der Vorschlagskanal wurde nicht gefunden.",
      ephemeral: true
    });
  }

  const data = {
    text,
    userId: interaction.user.id,
    up: [],
    down: []
  };

  const upButton = new ButtonBuilder()
    .setCustomId("avenix_vote_up")
    .setLabel("Dafür")
    .setEmoji("👍")
    .setStyle(ButtonStyle.Success);

  const downButton = new ButtonBuilder()
    .setCustomId("avenix_vote_down")
    .setLabel("Dagegen")
    .setEmoji("👎")
    .setStyle(ButtonStyle.Danger);

  const message = await channel.send({
    embeds: [createSuggestionEmbed(data)],
    components: [
      new ActionRowBuilder().addComponents(upButton, downButton)
    ]
  });

  suggestionVotes[message.id] = data;
  saveJson(VOTE_FILE, suggestionVotes);

  await interaction.reply({
    content: "Dein Vorschlag wurde erfolgreich gesendet!",
    ephemeral: true
  });
}

async function voteSuggestion(interaction, vote) {
  const data = suggestionVotes[interaction.message.id];

  if (!data) {
    return interaction.reply({
      content: "Dieser Vorschlag wurde nicht gefunden.",
      ephemeral: true
    });
  }

  data.up = data.up.filter(id => id !== interaction.user.id);
  data.down = data.down.filter(id => id !== interaction.user.id);

  if (vote === "up") {
    data.up.push(interaction.user.id);
  } else {
    data.down.push(interaction.user.id);
  }

  suggestionVotes[interaction.message.id] = data;
  saveJson(VOTE_FILE, suggestionVotes);

  await interaction.update({
    embeds: [createSuggestionEmbed(data)],
    components: interaction.message.components
  });
}

// ==========================================
// SLASH COMMANDS
// ==========================================

const commands = [
  new SlashCommandBuilder()
    .setName("vorschlag-panel")
    .setDescription("Zeigt das Vorschlags-Panel erneut an."),

  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Bannt ein Mitglied.")
    .addUserOption(option =>
      option.setName("user").setDescription("Mitglied").setRequired(true)
    )
    .addStringOption(option =>
      option.setName("grund").setDescription("Grund").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("unban")
    .setDescription("Entbannt einen Benutzer.")
    .addStringOption(option =>
      option.setName("userid").setDescription("Discord Benutzer-ID").setRequired(true)
    )
    .addStringOption(option =>
      option.setName("grund").setDescription("Grund").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Kickt ein Mitglied.")
    .addUserOption(option =>
      option.setName("user").setDescription("Mitglied").setRequired(true)
    )
    .addStringOption(option =>
      option.setName("grund").setDescription("Grund").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("timeout")
    .setDescription("Gibt einem Mitglied einen Timeout.")
    .addUserOption(option =>
      option.setName("user").setDescription("Mitglied").setRequired(true)
    )
    .addIntegerOption(option =>
      option.setName("minuten")
        .setDescription("Dauer in Minuten (1 bis 40320)")
        .setMinValue(1)
        .setMaxValue(40320)
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName("grund").setDescription("Grund").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Verwarnt ein Mitglied.")
    .addUserOption(option =>
      option.setName("user").setDescription("Mitglied").setRequired(true)
    )
    .addStringOption(option =>
      option.setName("grund").setDescription("Grund").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("clear")
    .setDescription("Löscht Nachrichten im aktuellen Kanal.")
    .addIntegerOption(option =>
      option.setName("anzahl")
        .setDescription("Anzahl der Nachrichten (1 bis 100)")
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    )
];

async function registerCommands() {
  try {
    const rest = new REST({ version: "10" }).setToken(
      process.env.DISCORD_TOKEN
    );

    await rest.put(
      Routes.applicationGuildCommands(
        client.application.id,
        CONFIG.guildId
      ),
      { body: commands.map(command => command.toJSON()) }
    );

    console.log("AVENIX Slash Commands wurden registriert.");
  } catch (error) {
    console.error("Slash Command Registrierung Fehler:", error);
  }
}

// ==========================================
// MODERATION COMMANDS
// ==========================================

async function handleBan(interaction) {
  const user = interaction.options.getUser("user");
  const reason = interaction.options.getString("grund") || "Kein Grund angegeben";

  const target = await interaction.guild.members.fetch(user.id).catch(() => null);
  const botMember = interaction.guild.members.me;

  if (!target) {
    return interaction.reply({ content: "Mitglied nicht gefunden.", ephemeral: true });
  }

  const error = canModerateTarget(interaction.member, target, botMember);
  if (error) {
    return interaction.reply({ content: error, ephemeral: true });
  }

  if (!botMember.permissions.has(PermissionFlagsBits.BanMembers)) {
    return interaction.reply({ content: "Mir fehlt die Berechtigung: Mitglieder bannen.", ephemeral: true });
  }

  try {
    await target.ban({ reason: `${reason} | Moderator: ${interaction.user.tag}` });

    await interaction.reply({
      content: `🔨 **${user.tag}** wurde gebannt.\nGrund: ${reason}`,
      ephemeral: true
    });

    await sendModLog(
      interaction.guild,
      "Mitglied gebannt",
      `**Benutzer:** ${user.tag} (${user.id})\n**Moderator:** ${interaction.user}\n**Grund:** ${reason}`
    );
  } catch (error) {
    console.error(error);
    await interaction.reply({ content: "Der Ban ist fehlgeschlagen.", ephemeral: true });
  }
}

async function handleUnban(interaction) {
  const userId = interaction.options.getString("userid");
  const reason = interaction.options.getString("grund") || "Kein Grund angegeben";

  if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
    return interaction.reply({ content: "Mir fehlt die Berechtigung: Mitglieder bannen.", ephemeral: true });
  }

  try {
    await interaction.guild.members.unban(
      userId,
      `${reason} | Moderator: ${interaction.user.tag}`
    );

    await interaction.reply({
      content: `Der Benutzer mit der ID **${userId}** wurde entbannt.`,
      ephemeral: true
    });

    await sendModLog(
      interaction.guild,
      "Mitglied entbannt",
      `**Benutzer-ID:** ${userId}\n**Moderator:** ${interaction.user}\n**Grund:** ${reason}`
    );
  } catch (error) {
    console.error(error);
    await interaction.reply({
      content: "Der Benutzer konnte nicht entbannt werden. Prüfe die ID und ob der Benutzer gebannt ist.",
      ephemeral: true
    });
  }
}

async function handleKick(interaction) {
  const user = interaction.options.getUser("user");
  const reason = interaction.options.getString("grund") || "Kein Grund angegeben";

  const target = await interaction.guild.members.fetch(user.id).catch(() => null);
  const botMember = interaction.guild.members.me;

  if (!target) {
    return interaction.reply({ content: "Mitglied nicht gefunden.", ephemeral: true });
  }

  const error = canModerateTarget(interaction.member, target, botMember);
  if (error) {
    return interaction.reply({ content: error, ephemeral: true });
  }

  if (!botMember.permissions.has(PermissionFlagsBits.KickMembers)) {
    return interaction.reply({ content: "Mir fehlt die Berechtigung: Mitglieder entfernen.", ephemeral: true });
  }

  try {
    await target.kick(`${reason} | Moderator: ${interaction.user.tag}`);

    await interaction.reply({
      content: `👢 **${user.tag}** wurde gekickt.\nGrund: ${reason}`,
      ephemeral: true
    });

    await sendModLog(
      interaction.guild,
      "Mitglied gekickt",
      `**Benutzer:** ${user.tag} (${user.id})\n**Moderator:** ${interaction.user}\n**Grund:** ${reason}`
    );
  } catch (error) {
    console.error(error);
    await interaction.reply({ content: "Der Kick ist fehlgeschlagen.", ephemeral: true });
  }
}

async function handleTimeout(interaction) {
  const user = interaction.options.getUser("user");
  const minutes = interaction.options.getInteger("minuten");
  const reason = interaction.options.getString("grund") || "Kein Grund angegeben";

  const target = await interaction.guild.members.fetch(user.id).catch(() => null);
  const botMember = interaction.guild.members.me;

  if (!target) {
    return interaction.reply({ content: "Mitglied nicht gefunden.", ephemeral: true });
  }

  const error = canModerateTarget(interaction.member, target, botMember);
  if (error) {
    return interaction.reply({ content: error, ephemeral: true });
  }

  if (!botMember.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    return interaction.reply({ content: "Mir fehlt die Berechtigung: Mitglieder moderieren.", ephemeral: true });
  }

  try {
    await target.timeout(
      minutes * 60 * 1000,
      `${reason} | Moderator: ${interaction.user.tag}`
    );

    await interaction.reply({
      content: `⏳ **${user.tag}** hat einen Timeout für **${minutes} Minuten** erhalten.\nGrund: ${reason}`,
      ephemeral: true
    });

    await sendModLog(
      interaction.guild,
      "Timeout vergeben",
      `**Benutzer:** ${user.tag} (${user.id})\n**Dauer:** ${minutes} Minuten\n**Moderator:** ${interaction.user}\n**Grund:** ${reason}`
    );
  } catch (error) {
    console.error(error);
    await interaction.reply({ content: "Der Timeout ist fehlgeschlagen.", ephemeral: true });
  }
}

async function handleWarn(interaction) {
  const user = interaction.options.getUser("user");
  const reason = interaction.options.getString("grund");

  const target = await interaction.guild.members.fetch(user.id).catch(() => null);

  if (!target) {
    return interaction.reply({ content: "Mitglied nicht gefunden.", ephemeral: true });
  }

  const error = canModerateTarget(
    interaction.member,
    target,
    interaction.guild.members.me
  );

  if (error) {
    return interaction.reply({ content: error, ephemeral: true });
  }

  const guildId = interaction.guild.id;

  if (!warnings[guildId]) warnings[guildId] = {};
  if (!warnings[guildId][user.id]) warnings[guildId][user.id] = [];

  warnings[guildId][user.id].push({
    moderatorId: interaction.user.id,
    reason,
    timestamp: Date.now()
  });

  saveJson(WARN_FILE, warnings);

  const count = warnings[guildId][user.id].length;

  await interaction.reply({
    content: `⚠️ **${user.tag}** wurde verwarnt.\n**Grund:** ${reason}\n**Verwarnungen insgesamt:** ${count}`,
    ephemeral: true
  });

  await sendModLog(
    interaction.guild,
    "Mitglied verwarnt",
    `**Benutzer:** ${user.tag} (${user.id})\n**Moderator:** ${interaction.user}\n**Grund:** ${reason}\n**Verwarnungen insgesamt:** ${count}`
  );
}

async function handleClear(interaction) {
  const amount = interaction.options.getInteger("anzahl");

  if (!interaction.channel || !interaction.channel.isTextBased()) {
    return interaction.reply({
      content: "Dieser Befehl funktioniert hier nicht.",
      ephemeral: true
    });
  }

  if (!interaction.channel.permissionsFor(interaction.guild.members.me)
    ?.has(PermissionFlagsBits.ManageMessages)) {
    return interaction.reply({
      content: "Mir fehlt die Berechtigung: Nachrichten verwalten.",
      ephemeral: true
    });
  }

  try {
    const deleted = await interaction.channel.bulkDelete(amount, true);

    await interaction.reply({
      content: `🧹 **${deleted.size}** Nachrichten wurden gelöscht.`,
      ephemeral: true
    });

    await sendModLog(
      interaction.guild,
      "Nachrichten gelöscht",
      `**Moderator:** ${interaction.user}\n**Kanal:** ${interaction.channel}\n**Gelöscht:** ${deleted.size} Nachrichten`
    );
  } catch (error) {
    console.error(error);
    await interaction.reply({
      content: "Die Nachrichten konnten nicht gelöscht werden.",
      ephemeral: true
    });
  }
}

// ==========================================
// AUDIT LOG MODERATION
// ==========================================

client.on(Events.GuildAuditLogEntryCreate, async (entry, guild) => {
  try {
    if (entry.executor?.id === client.user.id) return;

    if (entry.action === AuditLogEvent.MemberBanAdd) {
      await sendModLog(
        guild,
        "Mitglied gebannt",
        `**Benutzer-ID:** ${entry.targetId}\n**Moderator:** ${entry.executor || "Unbekannt"}\n**Grund:** ${entry.reason || "Kein Grund angegeben"}`
      );
    }

    if (entry.action === AuditLogEvent.MemberBanRemove) {
      await sendModLog(
        guild,
        "Mitglied entbannt",
        `**Benutzer-ID:** ${entry.targetId}\n**Moderator:** ${entry.executor || "Unbekannt"}`
      );
    }

    if (entry.action === AuditLogEvent.MemberKick) {
      await sendModLog(
        guild,
        "Mitglied gekickt",
        `**Benutzer-ID:** ${entry.targetId}\n**Moderator:** ${entry.executor || "Unbekannt"}\n**Grund:** ${entry.reason || "Kein Grund angegeben"}`
      );
    }

    if (
      entry.action === AuditLogEvent.MemberUpdate &&
      entry.changes?.some(change =>
        change.key === "communication_disabled_until"
      )
    ) {
      await sendModLog(
        guild,
        "Timeout geändert",
        `**Benutzer-ID:** ${entry.targetId}\n**Moderator:** ${entry.executor || "Unbekannt"}`
      );
    }
  } catch (error) {
    console.error("Audit Log Fehler:", error);
  }
});

// ==========================================
// INTERACTION HANDLER
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    // ------------------------------
    // SLASH COMMANDS
    // ------------------------------

    if (interaction.isChatInputCommand()) {
      if (!hasModeratorRole(interaction.member)) {
        return interaction.reply({
          content: "Du hast keine Berechtigung für diesen Befehl.",
          ephemeral: true
        });
      }

      switch (interaction.commandName) {
        case "vorschlag-panel": {
          await createSuggestionPanel();
          return interaction.reply({
            content: "Das Vorschlags-Panel wurde aktualisiert.",
            ephemeral: true
          });
        }

        case "ban":
          return handleBan(interaction);

        case "unban":
          return handleUnban(interaction);

        case "kick":
          return handleKick(interaction);

        case "timeout":
          return handleTimeout(interaction);

        case "warn":
          return handleWarn(interaction);

        case "clear":
          return handleClear(interaction);
      }
    }

    // ------------------------------
    // SELECT MENUS
    // ------------------------------

    if (interaction.isStringSelectMenu()) {
      if (interaction.customId === "avenix_ticket_select") {
        return createTicket(
          interaction,
          interaction.values[0]
        );
      }
    }

    // ------------------------------
    // BUTTONS
    // ------------------------------

    if (interaction.isButton()) {
      switch (interaction.customId) {
        case "avenix_ticket_close":
          return closeTicket(interaction);

        case "avenix_verify":
          return verifyMember(interaction);

        case "avenix_language_en":
          return interaction.update({
            embeds: [createVerifyEmbed("en")],
            components: [createVerifyButtons()]
          });

        case "avenix_language_de":
          return interaction.update({
            embeds: [createVerifyEmbed("de")],
            components: [createVerifyButtons()]
          });

        case "avenix_suggestion_create": {
          const modal = new ModalBuilder()
            .setCustomId("avenix_suggestion_modal")
            .setTitle("Neuen Vorschlag erstellen");

          const input = new TextInputBuilder()
            .setCustomId("avenix_suggestion_text")
            .setLabel("Dein Vorschlag")
            .setPlaceholder("Schreibe hier deinen Vorschlag...")
            .setStyle(TextInputStyle.Paragraph)
            .setMinLength(5)
            .setMaxLength(1000)
            .setRequired(true);

          modal.addComponents(
            new ActionRowBuilder().addComponents(input)
          );

          return interaction.showModal(modal);
        }

        case "avenix_vote_up":
          return voteSuggestion(interaction, "up");

        case "avenix_vote_down":
          return voteSuggestion(interaction, "down");
      }
    }

    // ------------------------------
    // MODALS
    // ------------------------------

    if (interaction.isModalSubmit()) {
      if (interaction.customId === "avenix_suggestion_modal") {
        return submitSuggestion(interaction);
      }
    }
  } catch (error) {
    console.error("Interaction Fehler:", error);

    const message = {
      content: "Es ist ein Fehler aufgetreten. Bitte versuche es erneut.",
      ephemeral: true
    };

    if (interaction.deferred) {
      await interaction.editReply(message).catch(() => {});
    } else if (interaction.replied) {
      await interaction.followUp(message).catch(() => {});
    } else {
      await interaction.reply(message).catch(() => {});
    }
  }
});

// ==========================================
// BOT START
// ==========================================

client.once(Events.ClientReady, async () => {
  console.log(`AVENIX System ${client.user.tag} ist online!`);

  await registerCommands();

  await createTicketPanel();
  await createVerifyPanel();
  await createSuggestionPanel();

  console.log("Alle AVENIX Systeme wurden geladen.");
});

// ==========================================
// LOGIN
// ==========================================

if (!process.env.DISCORD_TOKEN) {
  console.error("FEHLER: DISCORD_TOKEN fehlt in den Umgebungsvariablen!");
  process.exit(1);
}

client.login(process.env.DISCORD_TOKEN);
