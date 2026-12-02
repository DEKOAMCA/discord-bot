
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
    description: "Du benötigst Hilfe?",
    categoryId: "1572968884120592433",
    message: "Beschreibe bitte dein Problem."
  },
  order: {
    label: "Bestellung",
    emoji: "🛒",
    description: "Fragen zu einer Bestellung",
    categoryId: "1572968884250746951",
    message: "Beschreibe bitte deine Bestellung."
  },
  team: {
    label: "Team Ticket",
    emoji: "👥",
    description: "Fragen an das Team",
    categoryId: "1572968884389154847",
    message: "Beschreibe bitte dein Anliegen an das Team."
  },
  other: {
    label: "Sonstiges",
    emoji: "📩",
    description: "Ein anderes Anliegen",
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
    console.error("JSON-Datei konnte nicht geladen werden:", file, error);
    return {};
  }
}

function saveJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

const suggestionVotes = loadJson(VOTE_FILE);
const warnings = loadJson(WARN_FILE);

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
    member.id === member.guild.ownerId ||
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.roles.cache.has(CONFIG.moderatorRole)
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
    console.error("Moderations-Log konnte nicht gesendet werden:", error);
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
    console.error("Ticket-Log konnte nicht gesendet werden:", error);
  }
}

async function ensurePanel(channelId, embed, components) {
  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel || !channel.isTextBased()) return;

    const messages = await channel.messages.fetch({ limit: 50 });

    const existing = messages.find(message =>
      message.author.id === client.user.id &&
      message.embeds.some(e => e.title === embed.data.title)
    );

    if (existing) {
      await existing.edit({ embeds: [embed], components });
    } else {
      await channel.send({ embeds: [embed], components });
    }
  } catch (error) {
    console.error("Panel konnte nicht erstellt werden:", error);
  }
}

async function checkModerator(interaction) {
  if (!hasModeratorRole(interaction.member)) {
    await interaction.reply({
      content: "❌ Du hast keine Berechtigung für diesen Befehl.",
      ephemeral: true
    });
    return false;
  }
  return true;
}

async function checkTarget(interaction, target) {
  const guild = interaction.guild;
  const moderator = interaction.member;

  if (!target || target.user.bot) {
    await interaction.reply({
      content: "❌ Dieser Benutzer ist ungültig.",
      ephemeral: true
    });
    return false;
  }

  if (target.id === interaction.user.id) {
    await interaction.reply({
      content: "❌ Du kannst diese Aktion nicht gegen dich selbst ausführen.",
      ephemeral: true
    });
    return false;
  }

  if (target.id === guild.ownerId) {
    await interaction.reply({
      content: "❌ Der Serverbesitzer kann nicht Ziel dieser Aktion sein.",
      ephemeral: true
    });
    return false;
  }

  if (
    interaction.user.id !== guild.ownerId &&
    moderator.roles.highest.comparePositionTo(target.roles.highest) <= 0
  ) {
    await interaction.reply({
      content: "❌ Deine höchste Rolle muss über der Rolle des Benutzers stehen.",
      ephemeral: true
    });
    return false;
  }

  const botMember = await guild.members.fetchMe();

  if (
    botMember.roles.highest.comparePositionTo(target.roles.highest) <= 0
  ) {
    await interaction.reply({
      content: "❌ Meine höchste Rolle muss über der Rolle des Benutzers stehen.",
      ephemeral: true
    });
    return false;
  }

  return true;
}

// ==========================================
// WILLKOMMEN-SYSTEM
// ==========================================

client.on(Events.GuildMemberAdd, async member => {
  try {
    const channel = await member.guild.channels.fetch(CONFIG.welcomeChannel);
    if (!channel || !channel.isTextBased()) return;

    const embed = makeEmbed(
      "Willkommen bei AVENIX Service!",
      `Hey ${member}, herzlich willkommen auf unserem Server!\n\nDu bist Mitglied Nummer **${member.guild.memberCount}**.\n\nWir wünschen dir viel Spaß!`
    );

    embed.setThumbnail(member.user.displayAvatarURL({ size: 256 }));

    if (CONFIG.welcomeBanner) {
      embed.setImage(CONFIG.welcomeBanner);
    }

    await channel.send({ embeds: [embed] });
  } catch (error) {
    console.error("Willkommensnachricht fehlgeschlagen:", error);
  }
});

// ==========================================
// TICKET-SYSTEM
// ==========================================

async function createTicketPanel() {
  const embed = makeEmbed(
    "AVENIX | Ticket System",
    "Wähle unten eine Kategorie aus, um ein Ticket zu erstellen.\n\nUnser Team wird sich so schnell wie möglich um dich kümmern."
  );

  if (CONFIG.ticketBanner) {
    embed.setImage(CONFIG.ticketBanner);
  }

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
    embed,
    [new ActionRowBuilder().addComponents(menu)]
  );
}

async function createTicket(interaction, categoryKey) {
  const category = TICKET_CATEGORIES[categoryKey];

  if (!category) {
    return interaction.reply({
      content: "❌ Diese Ticket-Kategorie existiert nicht.",
      ephemeral: true
    });
  }

  const guild = interaction.guild;

  const existing = guild.channels.cache.find(channel =>
    channel.type === ChannelType.GuildText &&
    channel.topic === `AVENIX_TICKET:${interaction.user.id}`
  );

  if (existing) {
    return interaction.reply({
      content: `❌ Du hast bereits ein offenes Ticket: ${existing}`,
      ephemeral: true
    });
  }

  const parent = await guild.channels.fetch(category.categoryId).catch(() => null);

  if (!parent || parent.type !== ChannelType.GuildCategory) {
    return interaction.reply({
      content: "❌ Die Ticket-Kategorie wurde nicht gefunden. Bitte prüfe die Kategorie-ID.",
      ephemeral: true
    });
  }

  const channel = await guild.channels.create({
    name: `ticket-${interaction.user.username}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 80),
    type: ChannelType.GuildText,
    parent: category.categoryId,
    topic: `AVENIX_TICKET:${interaction.user.id}`,
    permissionOverwrites: [
      {
        id: guild.id,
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
          PermissionFlagsBits.ReadMessageHistory
        ]
      },
      {
        id: client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageChannels
        ]
      }
    ]
  });

  const closeButton = new ButtonBuilder()
    .setCustomId("avenix_ticket_close")
    .setLabel("Ticket schließen")
    .setEmoji("🔒")
    .setStyle(ButtonStyle.Danger);

  const embed = makeEmbed(
    `${category.emoji} ${category.label}`,
    `Hallo ${interaction.user}!\n\n${category.message}\n\nUnser Team wird sich bald bei dir melden.`
  );

  await channel.send({
    content: `<@${interaction.user.id}> <@&${CONFIG.teamRole}>`,
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(closeButton)
    ]
  });

  await interaction.reply({
    content: `✅ Dein Ticket wurde erstellt: ${channel}`,
    ephemeral: true
  });

  await sendTicketLog(
    guild,
    "Ticket erstellt",
    `Benutzer: ${interaction.user}\nKategorie: **${category.label}**\nKanal: ${channel}`
  );
}

async function closeTicket(interaction) {
  const channel = interaction.channel;

  if (
    !channel.topic ||
    !channel.topic.startsWith("AVENIX_TICKET:")
  ) {
    return interaction.reply({
      content: "❌ Das ist kein AVENIX-Ticket.",
      ephemeral: true
    });
  }

  const ownerId = channel.topic.split(":")[1];
  const isOwner = interaction.user.id === ownerId;
  const isTeam = hasModeratorRole(interaction.member) ||
    interaction.member.roles.cache.has(CONFIG.teamRole);

  if (!isOwner && !isTeam) {
    return interaction.reply({
      content: "❌ Du darfst dieses Ticket nicht schließen.",
      ephemeral: true
    });
  }

  await interaction.reply({
    content: "🔒 Dieses Ticket wird in 5 Sekunden geschlossen."
  });

  await sendTicketLog(
    interaction.guild,
    "Ticket geschlossen",
    `Ticket: **${channel.name}**\nGeschlossen von: ${interaction.user}`
  );

  setTimeout(async () => {
    await channel.delete("AVENIX Ticket geschlossen").catch(console.error);
  }, 5000);
}

// ==========================================
// VERIFY-SYSTEM
// ==========================================

function buildVerifyPanel(language = "de") {
  const embed = language === "en"
    ? makeEmbed(
        "AVENIX | Verification",
        "Welcome to our Discord server!\n\nPlease click the **Verify** button below to receive access to the server."
      )
    : makeEmbed(
        "AVENIX | Verifizierung",
        "Willkommen auf unserem Discord-Server!\n\nKlicke unten auf **Verifizieren**, um Zugriff auf den Server zu erhalten."
      );

  const verifyButton = new ButtonBuilder()
    .setCustomId("avenix_verify")
    .setLabel(language === "en" ? "Verify" : "Verifizieren")
    .setEmoji("✅")
    .setStyle(ButtonStyle.Success);

  const languageButton = new ButtonBuilder()
    .setCustomId("avenix_verify_language")
    .setLabel(language === "en" ? "Deutsch" : "English")
    .setEmoji("🌐")
    .setStyle(ButtonStyle.Secondary);

  return {
    embed,
    components: [
      new ActionRowBuilder().addComponents(
        verifyButton,
        languageButton
      )
    ]
  };
}

async function createVerifyPanel() {
  const panel = buildVerifyPanel("de");
  await ensurePanel(
    CONFIG.verifyChannel,
    panel.embed,
    panel.components
  );
}

async function verifyMember(interaction) {
  const role = await interaction.guild.roles.fetch(CONFIG.verifyRole).catch(() => null);

  if (!role) {
    return interaction.reply({
      content: "❌ Die Verifizierungsrolle wurde nicht gefunden.",
      ephemeral: true
    });
  }

  if (interaction.member.roles.cache.has(role.id)) {
    return interaction.reply({
      content: "✅ Du bist bereits verifiziert.",
      ephemeral: true
    });
  }

  await interaction.member.roles.add(role);

  await interaction.reply({
    content: "✅ Du wurdest erfolgreich verifiziert!",
    ephemeral: true
  });
}

// ==========================================
// VORSCHLAG-SYSTEM
// ==========================================

async function createSuggestionPanel() {
  const embed = makeEmbed(
    "AVENIX | Vorschläge",
    "Du hast eine Idee oder einen Verbesserungsvorschlag?\n\nKlicke auf den Button und teile deine Idee mit uns."
  );

  const button = new ButtonBuilder()
    .setCustomId("avenix_suggestion_create")
    .setLabel("Vorschlag erstellen")
    .setEmoji("💡")
    .setStyle(ButtonStyle.Primary);

  await ensurePanel(
    CONFIG.suggestionChannel,
    embed,
    [new ActionRowBuilder().addComponents(button)]
  );
}

function buildSuggestionEmbed(data) {
  return makeEmbed(
    "💡 Neuer Vorschlag",
    `**Von:** <@${data.userId}>\n\n**Vorschlag:**\n${data.text}\n\n👍 **${data.up.length}** | 👎 **${data.down.length}**`
  );
}

async function submitSuggestion(interaction) {
  const text = interaction.fields.getTextInputValue("suggestion_text");

  const channel = await interaction.guild.channels.fetch(CONFIG.suggestionChannel);

  if (!channel || !channel.isTextBased()) {
    return interaction.reply({
      content: "❌ Der Vorschlagskanal wurde nicht gefunden.",
      ephemeral: true
    });
  }

  const data = {
    userId: interaction.user.id,
    text,
    up: [],
    down: []
  };

  const upButton = new ButtonBuilder()
    .setCustomId("avenix_vote_up")
    .setLabel("👍")
    .setStyle(ButtonStyle.Success);

  const downButton = new ButtonBuilder()
    .setCustomId("avenix_vote_down")
    .setLabel("👎")
    .setStyle(ButtonStyle.Danger);

  const message = await channel.send({
    embeds: [buildSuggestionEmbed(data)],
    components: [
      new ActionRowBuilder().addComponents(upButton, downButton)
    ]
  });

  suggestionVotes[message.id] = data;
  saveJson(VOTE_FILE, suggestionVotes);

  await interaction.reply({
    content: "✅ Dein Vorschlag wurde eingereicht!",
    ephemeral: true
  });
}

async function voteSuggestion(interaction, type) {
  const data = suggestionVotes[interaction.message.id];

  if (!data) {
    return interaction.reply({
      content: "❌ Dieser Vorschlag wurde nicht gefunden.",
      ephemeral: true
    });
  }

  const userId = interaction.user.id;
  const otherType = type === "up" ? "down" : "up";

  data[otherType] = data[otherType].filter(id => id !== userId);

  if (data[type].includes(userId)) {
    data[type] = data[type].filter(id => id !== userId);
  } else {
    data[type].push(userId);
  }

  suggestionVotes[interaction.message.id] = data;
  saveJson(VOTE_FILE, suggestionVotes);

  await interaction.update({
    embeds: [buildSuggestionEmbed(data)],
    components: interaction.message.components
  });
}

// ==========================================
// SLASH COMMANDS
// ==========================================

const commands = [
  new SlashCommandBuilder()
    .setName("vorschlag-panel")
    .setDescription("Erstellt das Vorschlags-Panel"),

  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Bannt einen Benutzer")
    .addUserOption(option =>
      option.setName("user").setDescription("Benutzer").setRequired(true)
    )
    .addStringOption(option =>
      option.setName("grund").setDescription("Grund").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("unban")
    .setDescription("Entbannt einen Benutzer")
    .addStringOption(option =>
      option.setName("userid").setDescription("Discord Benutzer-ID").setRequired(true)
    )
    .addStringOption(option =>
      option.setName("grund").setDescription("Grund").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Kickt einen Benutzer")
    .addUserOption(option =>
      option.setName("user").setDescription("Benutzer").setRequired(true)
    )
    .addStringOption(option =>
      option.setName("grund").setDescription("Grund").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("timeout")
    .setDescription("Gibt einem Benutzer einen Timeout")
    .addUserOption(option =>
      option.setName("user").setDescription("Benutzer").setRequired(true)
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
    .setDescription("Verwarnt einen Benutzer")
    .addUserOption(option =>
      option.setName("user").setDescription("Benutzer").setRequired(true)
    )
    .addStringOption(option =>
      option.setName("grund").setDescription("Grund").setRequired(true).setMaxLength(400)
    ),

  new SlashCommandBuilder()
    .setName("clear")
    .setDescription("Löscht Nachrichten im aktuellen Kanal")
    .addIntegerOption(option =>
      option.setName("anzahl")
        .setDescription("Anzahl der Nachrichten (1 bis 100)")
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    )
].map(command => command.toJSON());

// ==========================================
// COMMAND REGISTRIEREN
// ==========================================

async function registerCommands() {
  try {
    const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);

    await rest.put(
      Routes.applicationGuildCommands(client.application.id, CONFIG.guildId),
      { body: commands }
    );

    console.log("AVENIX Slash Commands wurden registriert.");
  } catch (error) {
    console.error("Slash Commands konnten nicht registriert werden:", error);
  }
}

// ==========================================
// MODERATION COMMANDS
// ==========================================

async function handleModerationCommand(interaction) {
  const command = interaction.commandName;

  if (command === "vorschlag-panel") {
    if (!(await checkModerator(interaction))) return;

    await createSuggestionPanel();

    return interaction.reply({
      content: "✅ Das Vorschlags-Panel wurde erstellt bzw. aktualisiert.",
      ephemeral: true
    });
  }

  if (command === "clear") {
    if (!(await checkModerator(interaction))) return;

    if (!interaction.channel || !interaction.channel.isTextBased() ||
        !interaction.channel.bulkDelete) {
      return interaction.reply({
        content: "❌ Dieser Befehl funktioniert hier nicht.",
        ephemeral: true
      });
    }

    const botMember = await interaction.guild.members.fetchMe();

    if (!botMember.permissionsIn(interaction.channel).has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({
        content: "❌ Mir fehlt die Berechtigung **Nachrichten verwalten**.",
        ephemeral: true
      });
    }

    const amount = interaction.options.getInteger("anzahl");

    await interaction.deferReply({ ephemeral: true });

    try {
      const deleted = await interaction.channel.bulkDelete(amount, true);

      await sendModLog(
        interaction.guild,
        "Nachrichten gelöscht",
        `Moderator: ${interaction.user}\nKanal: ${interaction.channel}\nGelöscht: **${deleted.size}** Nachrichten`
      );

      return interaction.editReply(
        `✅ Es wurden **${deleted.size}** Nachrichten gelöscht.\n\nHinweis: Nachrichten, die älter als 14 Tage sind, können nicht per Bulk-Delete gelöscht werden.`
      );
    } catch (error) {
      console.error(error);
      return interaction.editReply("❌ Die Nachrichten konnten nicht gelöscht werden.");
    }
  }

  if (command === "warn") {
    if (!(await checkModerator(interaction))) return;

    const user = interaction.options.getUser("user");
    const reason = interaction.options.getString("grund");
    const target = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!target) {
      return interaction.reply({
        content: "❌ Der Benutzer ist nicht auf diesem Server.",
        ephemeral: true
      });
    }

    if (!(await checkTarget(interaction, target))) return;

    const guildId = interaction.guild.id;

    if (!warnings[guildId]) warnings[guildId] = {};
    if (!warnings[guildId][user.id]) warnings[guildId][user.id] = [];

    warnings[guildId][user.id].push({
      moderatorId: interaction.user.id,
      reason,
      timestamp: new Date().toISOString()
    });

    saveJson(WARN_FILE, warnings);

    const count = warnings[guildId][user.id].length;

    await sendModLog(
      interaction.guild,
      "Benutzer verwarnt",
      `Benutzer: ${user}\nModerator: ${interaction.user}\nGrund: ${reason}\nAnzahl Verwarnungen: **${count}**`
    );

    return interaction.reply({
      content: `⚠️ ${user} wurde verwarnt.\n**Grund:** ${reason}\n**Verwarnungen insgesamt:** ${count}`,
      ephemeral: true
    });
  }

  if (command === "ban") {
    if (!(await checkModerator(interaction))) return;

    const user = interaction.options.getUser("user");
    const reason = interaction.options.getString("grund") || "Kein Grund angegeben";
    const target = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!target) {
      return interaction.reply({
        content: "❌ Der Benutzer ist nicht auf diesem Server.",
        ephemeral: true
      });
    }

    if (!(await checkTarget(interaction, target))) return;

    await interaction.deferReply({ ephemeral: true });

    try {
      await target.ban({ reason: `${reason} | Moderator: ${interaction.user.tag}` });

      await sendModLog(
        interaction.guild,
        "Benutzer gebannt",
        `Benutzer: ${user.tag} (${user.id})\nModerator: ${interaction.user}\nGrund: ${reason}`
      );

      return interaction.editReply(`🔨 **${user.tag}** wurde gebannt.`);
    } catch (error) {
      console.error(error);
      return interaction.editReply("❌ Der Benutzer konnte nicht gebannt werden. Prüfe meine Berechtigungen.");
    }
  }

  if (command === "unban") {
    if (!(await checkModerator(interaction))) return;

    const userId = interaction.options.getString("userid");
    const reason = interaction.options.getString("grund") || "Kein Grund angegeben";

    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.reply({
        content: "❌ Bitte gib eine gültige Discord-Benutzer-ID an.",
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const ban = await interaction.guild.bans.fetch(userId).catch(() => null);

      if (!ban) {
        return interaction.editReply("❌ Dieser Benutzer ist nicht gebannt.");
      }

      await interaction.guild.members.unban(
        userId,
        `${reason} | Moderator: ${interaction.user.tag}`
      );

      await sendModLog(
        interaction.guild,
        "Benutzer entbannt",
        `Benutzer: ${ban.user.tag} (${userId})\nModerator: ${interaction.user}\nGrund: ${reason}`
      );

      return interaction.editReply(`✅ **${ban.user.tag}** wurde entbannt.`);
    } catch (error) {
      console.error(error);
      return interaction.editReply("❌ Der Benutzer konnte nicht entbannt werden.");
    }
  }

  if (command === "kick") {
    if (!(await checkModerator(interaction))) return;

    const user = interaction.options.getUser("user");
    const reason = interaction.options.getString("grund") || "Kein Grund angegeben";
    const target = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!target) {
      return interaction.reply({
        content: "❌ Der Benutzer ist nicht auf diesem Server.",
        ephemeral: true
      });
    }

    if (!(await checkTarget(interaction, target))) return;

    await interaction.deferReply({ ephemeral: true });

    try {
      await target.kick(`${reason} | Moderator: ${interaction.user.tag}`);

      await sendModLog(
        interaction.guild,
        "Benutzer gekickt",
        `Benutzer: ${user.tag}\nModerator: ${interaction.user}\nGrund: ${reason}`
      );

      return interaction.editReply(`👢 **${user.tag}** wurde gekickt.`);
    } catch (error) {
      console.error(error);
      return interaction.editReply("❌ Der Benutzer konnte nicht gekickt werden.");
    }
  }

  if (command === "timeout") {
    if (!(await checkModerator(interaction))) return;

    const user = interaction.options.getUser("user");
    const minutes = interaction.options.getInteger("minuten");
    const reason = interaction.options.getString("grund") || "Kein Grund angegeben";
    const target = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!target) {
      return interaction.reply({
        content: "❌ Der Benutzer ist nicht auf diesem Server.",
        ephemeral: true
      });
    }

    if (!(await checkTarget(interaction, target))) return;

    await interaction.deferReply({ ephemeral: true });

    try {
      await target.timeout(
        minutes * 60 * 1000,
        `${reason} | Moderator: ${interaction.user.tag}`
      );

      await sendModLog(
        interaction.guild,
        "Timeout vergeben",
        `Benutzer: ${user}\nModerator: ${interaction.user}\nDauer: **${minutes} Minuten**\nGrund: ${reason}`
      );

      return interaction.editReply(
        `⏳ **${user.tag}** hat einen Timeout für **${minutes} Minuten** erhalten.`
      );
    } catch (error) {
      console.error(error);
      return interaction.editReply("❌ Der Timeout konnte nicht vergeben werden.");
    }
  }
}

// ==========================================
// INTERACTIONS
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      await handleModerationCommand(interaction);
      return;
    }

    if (interaction.isStringSelectMenu()) {
      if (interaction.customId === "avenix_ticket_select") {
        await createTicket(interaction, interaction.values[0]);
      }
      return;
    }

    if (interaction.isButton()) {
      const id = interaction.customId;

      if (id === "avenix_ticket_close") {
        await closeTicket(interaction);
        return;
      }

      if (id === "avenix_verify") {
        await verifyMember(interaction);
        return;
      }

      if (id === "avenix_verify_language") {
        const currentLanguage = interaction.message.embeds[0]?.description?.includes("Please click")
          ? "en"
          : "de";

        const nextLanguage = currentLanguage === "de" ? "en" : "de";
        const panel = buildVerifyPanel(nextLanguage);

        await interaction.update({
          embeds: [panel.embed],
          components: panel.components
        });
        return;
      }

      if (id === "avenix_suggestion_create") {
        const modal = new ModalBuilder()
          .setCustomId("avenix_suggestion_modal")
          .setTitle("Vorschlag erstellen");

        const input = new TextInputBuilder()
          .setCustomId("suggestion_text")
          .setLabel("Dein Vorschlag")
          .setPlaceholder("Schreibe hier deinen Vorschlag...")
          .setStyle(TextInputStyle.Paragraph)
          .setMinLength(5)
          .setMaxLength(1000)
          .setRequired(true);

        modal.addComponents(
          new ActionRowBuilder().addComponents(input)
        );

        await interaction.showModal(modal);
        return;
      }

      if (id === "avenix_vote_up") {
        await voteSuggestion(interaction, "up");
        return;
      }

      if (id === "avenix_vote_down") {
        await voteSuggestion(interaction, "down");
        return;
      }
    }

    if (interaction.isModalSubmit()) {
      if (interaction.customId === "avenix_suggestion_modal") {
        await submitSuggestion(interaction);
      }
    }
  } catch (error) {
    console.error("Interaction-Fehler:", error);

    const reply = {
      content: "❌ Es ist ein Fehler aufgetreten. Bitte versuche es erneut.",
      ephemeral: true
    };

    if (interaction.deferred) {
      await interaction.editReply(reply).catch(() => {});
    } else if (interaction.replied) {
      await interaction.followUp(reply).catch(() => {});
    } else {
      await interaction.reply(reply).catch(() => {});
    }
  }
});

// ==========================================
// MANUELLE MODERATION LOGS
// ==========================================

client.on(Events.GuildAuditLogEntryCreate, async (entry, guild) => {
  try {
    if (!entry.executor || entry.executor.id === client.user.id) return;

    const executor = entry.executor;
    const targetId = entry.target?.id || "Unbekannt";

    if (entry.action === AuditLogEvent.MemberBanAdd) {
      await sendModLog(
        guild,
        "Manueller Ban erkannt",
        `Benutzer-ID: ${targetId}\nAusgeführt von: ${executor}`
      );
    }

    if (entry.action === AuditLogEvent.MemberBanRemove) {
      await sendModLog(
        guild,
        "Manueller Unban erkannt",
        `Benutzer-ID: ${targetId}\nAusgeführt von: ${executor}`
      );
    }

    if (entry.action === AuditLogEvent.MemberKick) {
      await sendModLog(
        guild,
        "Manueller Kick erkannt",
        `Benutzer-ID: ${targetId}\nAusgeführt von: ${executor}`
      );
    }

    if (entry.action === AuditLogEvent.MemberUpdate) {
      const timeoutChange = entry.changes?.find(change =>
        change.key === "communication_disabled_until"
      );

      if (timeoutChange) {
        await sendModLog(
          guild,
          "Timeout geändert",
          `Benutzer-ID: ${targetId}\nAusgeführt von: ${executor}`
        );
      }
    }
  } catch (error) {
    console.error("Audit-Log-Fehler:", error);
  }
});

// ==========================================
// BOT START
// ==========================================

client.once(Events.ClientReady, async () => {
  console.log(`AVENIX System#${client.user.discriminator} ist online!`);

  await registerCommands();

  await createTicketPanel();
  await createVerifyPanel();
  await createSuggestionPanel();
});

if (!process.env.DISCORD_TOKEN) {
  console.error("FEHLER: DISCORD_TOKEN fehlt in den Railway-Variablen!");
  process.exit(1);
}

client.login(process.env.DISCORD_TOKEN);
