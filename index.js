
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
// AVENIX SERVICE CONFIG
// ==========================================

const CONFIG = {
  adminRole: "1572968882845646879",
  color: 0x9410d1,
  guildId: "1572968882426220576",
  welcomeChannel: "1572968883281993869",
  welcomeBanner: "https://cdn.discordapp.com/attachments/1573860865868824647/1577318065358643220/66C198E5-271A-4D22-97A5-DA242EA292BA.png?ex=6b16b6eb&is=6b15656b&hm=",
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
    description: "Du benötigst Hilfe?",
    categoryId: "1572968884120592433",
    message: "Beschreibe bitte dein Problem."
  },
  order: {
    label: "Bestellung",
    emoji: "🛒",
    description: "Eine Bestellung aufgeben",
    categoryId: "1572968884250746951",
    message: "Was möchtest du bei AVENIX bestellen?"
  },
  team: {
    label: "Team Bewerbung",
    emoji: "👥",
    description: "Bewirb dich für unser Team",
    categoryId: "1572968884389154847",
    message: "Erzähle uns etwas über dich und deine Bewerbung."
  },
  other: {
    label: "Sonstiges",
    emoji: "📩",
    description: "Weitere Anliegen",
    categoryId: "1572968884250746955",
    message: "Wie können wir dir weiterhelfen?"
  }
};

// ==========================================
// VORSCHLÄGE SPEICHERN
// ==========================================

const VOTE_FILE = path.join(__dirname, "avenix-votes.json");

function loadVotes() {
  try {
    if (!fs.existsSync(VOTE_FILE)) return {};

    const parsed = JSON.parse(fs.readFileSync(VOTE_FILE, "utf8"));

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    for (const [id, data] of Object.entries(parsed)) {
      if (!data || typeof data !== "object") {
        delete parsed[id];
        continue;
      }

      data.up = Array.isArray(data.up) ? data.up : [];
      data.down = Array.isArray(data.down) ? data.down : [];
    }

    return parsed;
  } catch (error) {
    console.error("Vote-Datei Fehler:", error);
    return {};
  }
}

const suggestionVotes = loadVotes();

function saveVotes() {
  try {
    fs.writeFileSync(VOTE_FILE, JSON.stringify(suggestionVotes, null, 2));
  } catch (error) {
    console.error("Vote speichern fehlgeschlagen:", error);
  }
}

let suggestionLanguage = "de";

// ==========================================
// CLIENT
// ==========================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildPresences
  ]
});

// ==========================================
// MOD LOG SYSTEM
// ==========================================

async function sendModLog(guild, {
  title,
  description,
  moderator,
  target,
  reason,
  color = CONFIG.color
}) {
  try {
    const channel = await guild.channels.fetch(CONFIG.modLogChannel);

    if (!channel || !channel.isTextBased()) {
      console.error("Mod-Log-Channel nicht gefunden.");
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(title)
      .setTimestamp();

    if (description) embed.setDescription(description);

    if (moderator) {
      embed.addFields({
        name: "Moderator",
        value: `${moderator}`,
        inline: true
      });
    }

    if (target) {
      embed.addFields({
        name: "Betroffener Benutzer",
        value: `${target}`,
        inline: true
      });
    }

    if (reason) {
      embed.addFields({
        name: "Grund",
        value: String(reason).slice(0, 1024),
        inline: false
      });
    }

    embed.setFooter({
      text: "AVENIX Service • Moderation Logs"
    });

    await channel.send({ embeds: [embed] });
  } catch (error) {
    console.error("Mod-Log-Fehler:", error);
  }
}

// ==========================================
// MODERATIONSROLLE PRÜFEN
// ==========================================

async function hasModeratorRole(interaction) {
  if (!interaction.guild) return false;

  const member = await interaction.guild.members.fetch(interaction.user.id);

  return (
    member.roles.cache.has(CONFIG.moderatorRole) ||
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    interaction.guild.ownerId === interaction.user.id
  );
}

// ==========================================
// PANEL SYSTEM
// ==========================================

async function ensurePanel(channelId, title, embed, components = []) {
  try {
    const channel = await client.channels.fetch(channelId);

    if (!channel || !channel.isTextBased() || !channel.messages) {
      console.error("Panel-Channel nicht gefunden:", channelId);
      return false;
    }

    const messages = await channel.messages.fetch({ limit: 100 });

    const existing = messages.find(message =>
      message.author.id === client.user.id &&
      message.embeds.some(e => e.title === title)
    );

    if (existing) {
      await existing.edit({ embeds: [embed], components });
      console.log("Panel aktualisiert:", title);
      return true;
    }

    await channel.send({ embeds: [embed], components });
    console.log("Panel erstellt:", title);
    return true;
  } catch (error) {
    console.error("Panel-Fehler:", title, error);
    return false;
  }
}

// ==========================================
// WELCOME SYSTEM
// ==========================================

client.on(Events.GuildMemberAdd, async member => {
  try {
    const channel = await client.channels.fetch(CONFIG.welcomeChannel);
    if (!channel || !channel.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(CONFIG.color)
      .setTitle("AVENIX | WILLKOMMEN")
      .setDescription(
        `Willkommen auf **AVENIX Service**, ${member}!\n\n` +
        "Schön, dass du bei uns bist!\n\n" +
        "Bitte lies dir unsere Regeln durch und verifiziere dich, " +
        "um Zugriff auf unseren Server zu erhalten."
      )
      .setThumbnail(member.user.displayAvatarURL())
      .setImage(CONFIG.welcomeBanner)
      .addFields(
        { name: "Mitglied", value: member.user.tag, inline: true },
        { name: "Mitglieder", value: `${member.guild.memberCount}`, inline: true }
      )
      .setFooter({ text: "AVENIX Service • Willkommen" })
      .setTimestamp();

    await channel.send({ embeds: [embed] });
  } catch (error) {
    console.error("Welcome-Fehler:", error);
  }
});

// ==========================================
// TICKET PANEL
// ==========================================

async function createTicketPanel() {
  const embed = new EmbedBuilder()
    .setColor(CONFIG.color)
    .setTitle("AVENIX SERVICE | TICKETS")
    .setDescription(
      "Willkommen beim **AVENIX Ticket-System**!\n\n" +
      "Du benötigst Unterstützung oder möchtest eine Anfrage stellen?\n\n" +
      "Wähle unten die passende Kategorie aus. " +
      "Unser Team kümmert sich schnellstmöglich um dein Anliegen."
    )
    .setImage(CONFIG.ticketBanner)
    .addFields({
      name: "Verfügbare Kategorien",
      value:
        "🤝 Partner Ticket\n" +
        "🛠️ Support Ticket\n" +
        "🛒 Bestellung\n" +
        "👥 Team Bewerbung\n" +
        "📩 Sonstiges"
    })
    .setFooter({ text: "AVENIX Service • Ticket Support" });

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
    "AVENIX SERVICE | TICKETS",
    embed,
    [new ActionRowBuilder().addComponents(menu)]
  );
}

// ==========================================
// VERIFY PANEL
// ==========================================

function buildVerifyPanel(language = "de") {
  const german = language === "de";

  const embed = new EmbedBuilder()
    .setColor(CONFIG.color)
    .setTitle("AVENIX | VERIFY")
    .setDescription(
      german
        ? "Willkommen bei **AVENIX Service**!\n\n" +
          "Um Zugriff auf unseren Discord-Server zu erhalten, " +
          "musst du dich zuerst verifizieren.\n\n" +
          "Klicke auf den Button unter dieser Nachricht."
        : "Welcome to **AVENIX Service**!\n\n" +
          "To gain access to our Discord server, " +
          "you must verify yourself first.\n\n" +
          "Click the button below this message."
    )
    .addFields({
      name: german ? "🛡️ Verifizierung" : "🛡️ Verification",
      value: german
        ? "Klicke auf **Verifizieren**, um deine Member-Rolle zu erhalten."
        : "Click **Verify** to receive your member role."
    })
    .setFooter({ text: "AVENIX Service • Verification System" });

  const verifyButton = new ButtonBuilder()
    .setCustomId("avenix_verify")
    .setLabel(german ? "Verifizieren" : "Verify")
    .setEmoji("🛡️")
    .setStyle(ButtonStyle.Success);

  const languageButton = new ButtonBuilder()
    .setCustomId(german ? "avenix_language_en" : "avenix_language_de")
    .setLabel(german ? "English" : "Deutsch")
    .setEmoji(german ? "🇬🇧" : "🇩🇪")
    .setStyle(ButtonStyle.Primary);

  return {
    embed,
    components: [
      new ActionRowBuilder().addComponents(verifyButton, languageButton)
    ]
  };
}

async function createVerifyPanel() {
  const panel = buildVerifyPanel("de");

  return ensurePanel(
    CONFIG.verifyChannel,
    "AVENIX | VERIFY",
    panel.embed,
    panel.components
  );
}

// ==========================================
// VORSCHLAG PANEL
// ==========================================

function buildSuggestionPanel(language = "de") {
  const german = language === "de";

  const embed = new EmbedBuilder()
    .setColor(CONFIG.color)
    .setTitle("AVENIX | VORSCHLÄGE 💡")
    .setDescription(
      german
        ? "Du hast eine Idee oder einen Verbesserungsvorschlag?\n\n" +
          "Dann teile ihn mit unserer Community!\n\n" +
          "Klicke auf **Vorschlag einreichen**, um deinen Vorschlag zu veröffentlichen.\n\n" +
          "Andere Mitglieder können anschließend mit 👍 oder 👎 abstimmen."
        : "Do you have an idea or suggestion for improvement?\n\n" +
          "Share it with our community!\n\n" +
          "Click **Submit suggestion** to publish your suggestion.\n\n" +
          "Other members can then vote with 👍 or 👎."
    )
    .addFields({
      name: german ? "📌 Hinweis" : "📌 Note",
      value: german
        ? "Bitte bleibe freundlich und beschreibe deine Vorschläge möglichst genau."
        : "Please be respectful and describe your suggestions as clearly as possible."
    })
    .setFooter({ text: "AVENIX Service • Suggestions" });

  const createButton = new ButtonBuilder()
    .setCustomId("avenix_suggestion_create")
    .setLabel(german ? "Vorschlag einreichen" : "Submit suggestion")
    .setEmoji("💡")
    .setStyle(ButtonStyle.Primary);

  const languageButton = new ButtonBuilder()
    .setCustomId(
      german
        ? "avenix_suggestion_language_en"
        : "avenix_suggestion_language_de"
    )
    .setLabel(german ? "English" : "Deutsch")
    .setEmoji(german ? "🇬🇧" : "🇩🇪")
    .setStyle(ButtonStyle.Secondary);

  return {
    embed,
    components: [
      new ActionRowBuilder().addComponents(createButton, languageButton)
    ]
  };
}

async function createSuggestionPanel() {
  const panel = buildSuggestionPanel(suggestionLanguage);

  return ensurePanel(
    CONFIG.suggestionChannel,
    "AVENIX | VORSCHLÄGE 💡",
    panel.embed,
    panel.components
  );
}

// ==========================================
// VORSCHLAG EMBED
// ==========================================

function buildSuggestionEmbed(data, messageId) {
  const votes = suggestionVotes[messageId] || { up: [], down: [] };

  return new EmbedBuilder()
    .setColor(CONFIG.color)
    .setTitle(`💡 ${data.title}`)
    .setDescription(data.description)
    .addFields(
      { name: "👍 Dafür", value: `${votes.up.length}`, inline: true },
      { name: "👎 Dagegen", value: `${votes.down.length}`, inline: true },
      { name: "Eingereicht von", value: `<@${data.authorId}>`, inline: false }
    )
    .setFooter({ text: "AVENIX Service • Vorschlags-System" })
    .setTimestamp();
}

// ==========================================
// VORSCHLAG FORMULAR
// ==========================================

async function openSuggestionModal(interaction) {
  const german = suggestionLanguage === "de";

  const modal = new ModalBuilder()
    .setCustomId("avenix_suggestion_modal")
    .setTitle(german ? "Vorschlag einreichen" : "Submit suggestion");

  const titleInput = new TextInputBuilder()
    .setCustomId("suggestion_title")
    .setLabel(german ? "Titel deines Vorschlags" : "Suggestion title")
    .setPlaceholder(
      german ? "Gib deinem Vorschlag einen Titel" : "Give your suggestion a title"
    )
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(true);

  const descriptionInput = new TextInputBuilder()
    .setCustomId("suggestion_description")
    .setLabel(german ? "Beschreibung" : "Description")
    .setPlaceholder(
      german
        ? "Beschreibe deinen Vorschlag genauer..."
        : "Describe your suggestion..."
    )
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(4000)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(descriptionInput)
  );

  await interaction.showModal(modal);
}

// ==========================================
// VORSCHLAG ABSENDEN
// ==========================================

async function submitSuggestion(interaction) {
  await interaction.deferReply({ ephemeral: true });

  try {
    const title = interaction.fields.getTextInputValue("suggestion_title").trim();
    const description = interaction.fields.getTextInputValue("suggestion_description").trim();

    if (!title || !description) {
      return interaction.editReply("Bitte fülle beide Felder aus.");
    }

    const channel = await client.channels.fetch(CONFIG.suggestionChannel);

    if (!channel || !channel.isTextBased()) {
      return interaction.editReply("Der Vorschlags-Channel wurde nicht gefunden.");
    }

    const data = {
      title,
      description,
      authorId: interaction.user.id
    };

    const message = await channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(CONFIG.color)
          .setTitle(`💡 ${title}`)
          .setDescription(description)
          .setFooter({ text: "AVENIX Service • Suggestions" })
      ]
    });

    suggestionVotes[message.id] = {
      ...data,
      up: [],
      down: []
    };

    saveVotes();

    await message.edit({
      embeds: [buildSuggestionEmbed(data, message.id)],
      components: [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("avenix_suggestion_up")
            .setLabel("Dafür")
            .setEmoji("👍")
            .setStyle(ButtonStyle.Success),
          new ButtonBuilder()
            .setCustomId("avenix_suggestion_down")
            .setLabel("Dagegen")
            .setEmoji("👎")
            .setStyle(ButtonStyle.Danger)
        )
      ]
    });

    await interaction.editReply(
      suggestionLanguage === "de"
        ? "Dein Vorschlag wurde veröffentlicht! 💜"
        : "Your suggestion has been published! 💜"
    );
  } catch (error) {
    console.error("Vorschlag-Fehler:", error);
    await interaction.editReply(
      "Dein Vorschlag konnte leider nicht veröffentlicht werden."
    ).catch(() => {});
  }
}

// ==========================================
// VORSCHLAG ABSTIMMEN
// ==========================================

async function voteSuggestion(interaction, type) {
  await interaction.deferUpdate();

  try {
    const messageId = interaction.message.id;
    const userId = interaction.user.id;
    const data = suggestionVotes[messageId];

    if (!data) {
      return interaction.followUp({
        content: "Dieser Vorschlag konnte nicht gefunden werden.",
        ephemeral: true
      });
    }

    data.up = Array.isArray(data.up) ? data.up : [];
    data.down = Array.isArray(data.down) ? data.down : [];

    const alreadyVoted = data[type].includes(userId);

    data.up = data.up.filter(id => id !== userId);
    data.down = data.down.filter(id => id !== userId);

    if (!alreadyVoted) data[type].push(userId);

    saveVotes();

    await interaction.message.edit({
      embeds: [buildSuggestionEmbed(data, messageId)]
    });

    await interaction.followUp({
      content: alreadyVoted
        ? "Deine Stimme wurde zurückgenommen."
        : type === "up"
          ? "Du hast mit 👍 abgestimmt!"
          : "Du hast mit 👎 abgestimmt!",
      ephemeral: true
    });
  } catch (error) {
    console.error("Abstimmungs-Fehler:", error);
    await interaction.followUp({
      content: "Beim Abstimmen ist ein Fehler aufgetreten.",
      ephemeral: true
    }).catch(() => {});
  }
}

// ==========================================
// MODERATION: BAN
// ==========================================

async function handleBanCommand(interaction) {
  if (!interaction.guild) {
    return interaction.reply({ content: "Dieser Befehl funktioniert nur auf einem Server.", ephemeral: true });
  }

  if (!(await hasModeratorRole(interaction))) {
    return interaction.reply({ content: "Du benötigst die AVENIX Moderationsrolle.", ephemeral: true });
  }

  const guild = interaction.guild;
  const targetUser = interaction.options.getUser("user", true);
  const reason = interaction.options.getString("grund") || "Kein Grund angegeben";

  if ([interaction.user.id, client.user.id, guild.ownerId].includes(targetUser.id)) {
    return interaction.reply({ content: "Dieser Benutzer kann nicht gebannt werden.", ephemeral: true });
  }

  try {
    const botMember = await guild.members.fetchMe();
    const moderator = await guild.members.fetch(interaction.user.id);
    const targetMember = await guild.members.fetch(targetUser.id).catch(() => null);

    if (!botMember.permissions.has(PermissionFlagsBits.BanMembers)) {
      return interaction.reply({ content: "Der Bot benötigt die Berechtigung Mitglieder bannen.", ephemeral: true });
    }

    if (!targetMember) {
      return interaction.reply({ content: "Dieser Benutzer ist nicht auf dem Server. Verwende /unban.", ephemeral: true });
    }

    if (moderator.id !== guild.ownerId &&
        moderator.roles.highest.comparePositionTo(targetMember.roles.highest) <= 0) {
      return interaction.reply({ content: "Deine höchste Rolle muss über der Rolle des Zielmitglieds stehen.", ephemeral: true });
    }

    if (botMember.roles.highest.comparePositionTo(targetMember.roles.highest) <= 0) {
      return interaction.reply({ content: "Die Bot-Rolle steht nicht hoch genug, um diesen Benutzer zu bannen.", ephemeral: true });
    }

    await guild.members.ban(targetUser.id, {
      reason: `Von ${interaction.user.tag} gebannt: ${reason.slice(0, 400)}`
    });

    await sendModLog(guild, {
      title: "🔨 BENUTZER GEBANNT",
      moderator: interaction.user,
      target: `${targetUser.tag} (${targetUser.id})`,
      reason,
      color: 0xe74c3c
    });

    return interaction.reply({
      content: `🔨 **${targetUser.tag}** wurde erfolgreich gebannt.\n**Grund:** ${reason}`,
      ephemeral: true
    });
  } catch (error) {
    console.error("BAN FEHLER:", error);
    return interaction.reply({
      content: `Der Bann ist fehlgeschlagen. Fehler: ${error.message}`,
      ephemeral: true
    }).catch(() => {});
  }
}

// ==========================================
// MODERATION: UNBAN
// ==========================================

async function handleUnbanCommand(interaction) {
  if (!interaction.guild) {
    return interaction.reply({ content: "Dieser Befehl funktioniert nur auf einem Server.", ephemeral: true });
  }

  if (!(await hasModeratorRole(interaction))) {
    return interaction.reply({ content: "Du benötigst die AVENIX Moderationsrolle.", ephemeral: true });
  }

  const guild = interaction.guild;
  const userId = interaction.options.getString("user_id", true).trim();
  const reason = interaction.options.getString("grund") || "Kein Grund angegeben";

  if (!/^\d{17,20}$/.test(userId)) {
    return interaction.reply({ content: "Bitte gib eine gültige Discord-Benutzer-ID ein.", ephemeral: true });
  }

  try {
    const botMember = await guild.members.fetchMe();

    if (!botMember.permissions.has(PermissionFlagsBits.BanMembers)) {
      return interaction.reply({ content: "Der Bot benötigt die Berechtigung Mitglieder bannen.", ephemeral: true });
    }

    const ban = await guild.bans.fetch(userId).catch(() => null);

    if (!ban) {
      return interaction.reply({ content: "Dieser Benutzer ist nicht auf dem Server gebannt.", ephemeral: true });
    }

    await guild.members.unban(userId, `Von ${interaction.user.tag} entbannt: ${reason.slice(0, 400)}`);

    await sendModLog(guild, {
      title: "✅ BENUTZER ENTBANNT",
      moderator: interaction.user,
      target: `${ban.user.tag} (${userId})`,
      reason,
      color: 0x2ecc71
    });

    return interaction.reply({
      content: `✅ **${ban.user.tag}** wurde erfolgreich entbannt.\n**Grund:** ${reason}`,
      ephemeral: true
    });
  } catch (error) {
    console.error("UNBAN FEHLER:", error);
    return interaction.reply({
      content: `Das Entbannen ist fehlgeschlagen. Fehler: ${error.message}`,
      ephemeral: true
    }).catch(() => {});
  }
}

// ==========================================
// MODERATION: KICK
// ==========================================

async function handleKickCommand(interaction) {
  if (!interaction.guild) {
    return interaction.reply({ content: "Dieser Befehl funktioniert nur auf einem Server.", ephemeral: true });
  }

  if (!(await hasModeratorRole(interaction))) {
    return interaction.reply({ content: "Du benötigst die AVENIX Moderationsrolle.", ephemeral: true });
  }

  const guild = interaction.guild;
  const targetUser = interaction.options.getUser("user", true);
  const reason = interaction.options.getString("grund") || "Kein Grund angegeben";

  if ([interaction.user.id, client.user.id, guild.ownerId].includes(targetUser.id)) {
    return interaction.reply({ content: "Dieser Benutzer kann nicht gekickt werden.", ephemeral: true });
  }

  try {
    const botMember = await guild.members.fetchMe();
    const moderator = await guild.members.fetch(interaction.user.id);
    const targetMember = await guild.members.fetch(targetUser.id);

    if (!botMember.permissions.has(PermissionFlagsBits.KickMembers)) {
      return interaction.reply({ content: "Der Bot benötigt die Berechtigung Mitglieder kicken.", ephemeral: true });
    }

    if (moderator.id !== guild.ownerId &&
        moderator.roles.highest.comparePositionTo(targetMember.roles.highest) <= 0) {
      return interaction.reply({ content: "Deine höchste Rolle muss über der Rolle des Zielmitglieds stehen.", ephemeral: true });
    }

    if (botMember.roles.highest.comparePositionTo(targetMember.roles.highest) <= 0) {
      return interaction.reply({ content: "Die Bot-Rolle steht nicht hoch genug, um diesen Benutzer zu kicken.", ephemeral: true });
    }

    await targetMember.kick(`Von ${interaction.user.tag} gekickt: ${reason.slice(0, 400)}`);

    await sendModLog(guild, {
      title: "👢 BENUTZER GEKICKT",
      moderator: interaction.user,
      target: `${targetUser.tag} (${targetUser.id})`,
      reason,
      color: 0xe67e22
    });

    return interaction.reply({
      content: `👢 **${targetUser.tag}** wurde gekickt.\n**Grund:** ${reason}`,
      ephemeral: true
    });
  } catch (error) {
    console.error("KICK FEHLER:", error);
    return interaction.reply({
      content: `Der Kick ist fehlgeschlagen. Fehler: ${error.message}`,
      ephemeral: true
    }).catch(() => {});
  }
}

// ==========================================
// MODERATION: TIMEOUT
// ==========================================

async function handleTimeoutCommand(interaction) {
  if (!interaction.guild) {
    return interaction.reply({ content: "Dieser Befehl funktioniert nur auf einem Server.", ephemeral: true });
  }

  if (!(await hasModeratorRole(interaction))) {
    return interaction.reply({ content: "Du benötigst die AVENIX Moderationsrolle.", ephemeral: true });
  }

  const guild = interaction.guild;
  const targetUser = interaction.options.getUser("user", true);
  const duration = interaction.options.getInteger("minuten", true);
  const reason = interaction.options.getString("grund") || "Kein Grund angegeben";

  if ([interaction.user.id, client.user.id, guild.ownerId].includes(targetUser.id)) {
    return interaction.reply({ content: "Dieser Benutzer kann keinen Timeout erhalten.", ephemeral: true });
  }

  try {
    const botMember = await guild.members.fetchMe();
    const moderator = await guild.members.fetch(interaction.user.id);
    const targetMember = await guild.members.fetch(targetUser.id);

    if (!botMember.permissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: "Der Bot benötigt die Berechtigung Mitglieder moderieren.", ephemeral: true });
    }

    if (moderator.id !== guild.ownerId &&
        moderator.roles.highest.comparePositionTo(targetMember.roles.highest) <= 0) {
      return interaction.reply({ content: "Deine höchste Rolle muss über der Rolle des Zielmitglieds stehen.", ephemeral: true });
    }

    if (botMember.roles.highest.comparePositionTo(targetMember.roles.highest) <= 0) {
      return interaction.reply({ content: "Die Bot-Rolle steht nicht hoch genug, um diesen Benutzer zu timeouten.", ephemeral: true });
    }

    await targetMember.timeout(duration * 60 * 1000, `Von ${interaction.user.tag} timeoutet: ${reason.slice(0, 400)}`);

    await sendModLog(guild, {
      title: "⏳ TIMEOUT VERGEBEN",
      moderator: interaction.user,
      target: `${targetUser.tag} (${targetUser.id})`,
      reason: `${reason}\nDauer: ${duration} Minute(n)`,
      color: 0xf1c40f
    });

    return interaction.reply({
      content: `⏳ **${targetUser.tag}** hat einen Timeout erhalten.\n**Dauer:** ${duration} Minute(n)\n**Grund:** ${reason}`,
      ephemeral: true
    });
  } catch (error) {
    console.error("TIMEOUT FEHLER:", error);
    return interaction.reply({
      content: `Der Timeout ist fehlgeschlagen. Fehler: ${error.message}`,
      ephemeral: true
    }).catch(() => {});
  }
}

// ==========================================
// MANUELLE MODERATION IM AUDIT-LOG ERFASSEN
// ==========================================

client.on(Events.GuildAuditLogEntryCreate, async (entry, guild) => {
  try {
    if (entry.executorId === client.user.id) return;

    const executor = entry.executor
      ? `${entry.executor.tag || entry.executor.username} (${entry.executorId})`
      : `Unbekannt (${entry.executorId || "keine ID"})`;

    const target = entry.target
      ? `${entry.target.tag || entry.target.username || entry.target.id}`
      : `Unbekannt (${entry.targetId || "keine ID"})`;

    const reason = entry.reason || "Kein Grund angegeben";

    if (entry.action === AuditLogEvent.MemberBanAdd) {
      await sendModLog(guild, {
        title: "🔨 MANUELLER BANN", moderator: executor, target, reason, color: 0xe74c3c
      });
    }

    if (entry.action === AuditLogEvent.MemberBanRemove) {
      await sendModLog(guild, {
        title: "✅ MANUELLER UNBANN", moderator: executor, target, reason, color: 0x2ecc71
      });
    }

    if (entry.action === AuditLogEvent.MemberKick) {
      await sendModLog(guild, {
        title: "👢 MANUELLER KICK", moderator: executor, target, reason, color: 0xe67e22
      });
    }

    if (entry.action === AuditLogEvent.MemberUpdate) {
      const timeoutChange = entry.changes?.find(change =>
        change.key === "communication_disabled_until"
      );

      if (timeoutChange) {
        const timeoutActive = Boolean(timeoutChange.new);

        await sendModLog(guild, {
          title: timeoutActive ? "⏳ TIMEOUT GESETZT" : "✅ TIMEOUT ENTFERNT",
          moderator: executor,
          target,
          reason,
          description: timeoutActive
            ? `Timeout bis: ${new Date(timeoutChange.new).toLocaleString("de-DE")}`
            : "Der Timeout wurde entfernt.",
          color: timeoutActive ? 0xf1c40f : 0x2ecc71
        });
      }
    }
  } catch (error) {
    console.error("Audit-Log-Fehler:", error);
  }
});

// ==========================================
// TICKET ERSTELLEN
// ==========================================

async function createTicket(interaction, categoryKey) {
  await interaction.deferReply({ ephemeral: true });

  try {
    const guild = interaction.guild;
    const user = interaction.user;
    const category = TICKET_CATEGORIES[categoryKey];

    if (!category) return interaction.editReply("Diese Ticket-Kategorie existiert nicht.");

    const channels = await guild.channels.fetch();

    const existing = channels.find(channel =>
      channel &&
      channel.type === ChannelType.GuildText &&
      channel.topic?.includes(`owner:${user.id}`)
    );

    if (existing) {
      return interaction.editReply(`Du hast bereits ein offenes Ticket: ${existing}`);
    }

    const parent = await guild.channels.fetch(category.categoryId);

    if (!parent || parent.type !== ChannelType.GuildCategory) {
      return interaction.editReply("Die Ticket-Kategorie wurde nicht gefunden.");
    }

    const teamRole = await guild.roles.fetch(CONFIG.teamRole);

    if (!teamRole) return interaction.editReply("Die Team-Rolle wurde nicht gefunden.");

    const safeName = user.username.toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 35) || "user";

    const channel = await guild.channels.create({
      name: `ticket-${safeName}`,
      type: ChannelType.GuildText,
      parent: category.categoryId,
      topic: `AVENIX_TICKET owner:${user.id} type:${categoryKey}`,
      permissionOverwrites: [
        {
          id: guild.roles.everyone.id,
          deny: [PermissionFlagsBits.ViewChannel]
        },
        {
          id: user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks
          ]
        },
        {
          id: teamRole.id,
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
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels
          ]
        }
      ]
    });

    const embed = new EmbedBuilder()
      .setColor(CONFIG.color)
      .setTitle(`AVENIX | ${category.label}`)
      .setDescription(
        `Hallo ${user}!\n\n${category.message}\n\n` +
        "Unser Team wird sich schnellstmöglich bei dir melden."
      )
      .addFields({
        name: "Ticket-Ersteller",
        value: `${user}`,
        inline: true
      })
      .setFooter({ text: "AVENIX Service • Support" })
      .setTimestamp();

    const closeButton = new ButtonBuilder()
      .setCustomId("avenix_ticket_close")
      .setLabel("Ticket schließen")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger);

    await channel.send({
      content: `<@&${CONFIG.teamRole}>`,
      embeds: [embed],
      components: [new ActionRowBuilder().addComponents(closeButton)],
      allowedMentions: { roles: [CONFIG.teamRole] }
    });

    await interaction.editReply({
      content: `Dein Ticket wurde erfolgreich erstellt: ${channel}`
    });
  } catch (error) {
    console.error("Ticket-Erstellungsfehler:", error);
    await interaction.editReply({
      content: "Beim Erstellen deines Tickets ist ein Fehler aufgetreten."
    }).catch(() => {});
  }
}

// ==========================================
// VERIFY AUSFÜHREN
// ==========================================

async function verifyMember(interaction) {
  await interaction.deferReply({ ephemeral: true });

  try {
    const guild = interaction.guild;
    const role = await guild.roles.fetch(CONFIG.verifyRole);

    if (!role) return interaction.editReply("Verified-Rolle nicht gefunden.");

    const member = await guild.members.fetch(interaction.user.id);

    if (member.roles.cache.has(role.id)) {
      return interaction.editReply("Du bist bereits verifiziert! 💜");
    }

    const botMember = await guild.members.fetchMe();

    if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.editReply("Der Bot benötigt die Berechtigung Rollen verwalten.");
    }

    if (role.position >= botMember.roles.highest.position) {
      return interaction.editReply("Die Verified-Rolle muss unter der höchsten Bot-Rolle stehen.");
    }

    await member.roles.add(role, "AVENIX Verification");

    const description = interaction.message.embeds[0]?.description || "";
    const isEnglish = description.includes("Welcome to **AVENIX Service**");

    return interaction.editReply(
      isEnglish
        ? "You have successfully verified! Welcome to AVENIX. 💜"
        : "Du hast dich erfolgreich verifiziert! Willkommen bei AVENIX. 💜"
    );
  } catch (error) {
    console.error("Verify-Fehler:", error);
    return interaction.editReply("Die Verifizierung ist fehlgeschlagen.").catch(() => {});
  }
}

// ==========================================
// TICKET SCHLIESSEN
// ==========================================

async function closeTicket(interaction) {
  const channel = interaction.channel;

  if (!channel || !channel.topic?.startsWith("AVENIX_TICKET")) {
    return interaction.reply({
      content: "Das ist kein gültiges AVENIX Ticket.",
      ephemeral: true
    });
  }

  const member = await interaction.guild.members.fetch(interaction.user.id);
  const ownerId = channel.topic.match(/owner:(\d+)/)?.[1];

  const isOwner = interaction.user.id === ownerId;
  const isTeam = member.roles.cache.has(CONFIG.teamRole);
  const isAdmin = member.permissions.has(PermissionFlagsBits.Administrator);

  if (!isOwner && !isTeam && !isAdmin) {
    return interaction.reply({
      content: "Du darfst dieses Ticket nicht schließen.",
      ephemeral: true
    });
  }

  await interaction.reply({
    content: "🔒 Dieses Ticket wird in 5 Sekunden geschlossen.",
    ephemeral: true
  });

  try {
    const logChannel = await client.channels.fetch(CONFIG.ticketLogChannel);

    if (logChannel && logChannel.isTextBased()) {
      const logEmbed = new EmbedBuilder()
        .setColor(CONFIG.color)
        .setTitle("AVENIX | TICKET GESCHLOSSEN")
        .addFields(
          { name: "Ticket", value: channel.name, inline: true },
          { name: "Ersteller", value: ownerId ? `<@${ownerId}>` : "Unbekannt", inline: true },
          { name: "Geschlossen von", value: `${interaction.user}`, inline: true }
        )
        .setTimestamp();

      await logChannel.send({ embeds: [logEmbed] });
    }
  } catch (error) {
    console.error("Ticket-Log-Fehler:", error);
  }

  setTimeout(async () => {
    try {
      await channel.delete("AVENIX Ticket geschlossen");
    } catch (error) {
      console.error("Ticket-Löschfehler:", error);
    }
  }, 5000);
}

// ==========================================
// AVENIX STATS SYSTEM
// ==========================================

const STATS_CATEGORY_NAME = "📌 AVENIX STATS";

const STATS_CHANNELS = [
  { key: "members", prefix: "👥・Mitglieder:" },
  { key: "online", prefix: "🟢・Online:" },
  { key: "boosts", prefix: "🚀・Boosts:" }
];

let statsUpdating = false;
let statsUpdatePending = false;
let statsUpdateTimer = null;

async function updateAvenixStats(guild, refreshMembers = false) {
  if (!guild || guild.id !== CONFIG.guildId) return;

  if (statsUpdating) {
    statsUpdatePending = true;
    return;
  }

  statsUpdating = true;

  try {
    await guild.channels.fetch();

    if (refreshMembers) {
      await guild.members.fetch({ withPresences: true });
    }

    let category = guild.channels.cache.find(channel =>
      channel.type === ChannelType.GuildCategory &&
      channel.name === STATS_CATEGORY_NAME
    );

    const permissionOverwrites = [
      {
        id: guild.roles.everyone.id,
        allow: [PermissionFlagsBits.ViewChannel],
        deny: [PermissionFlagsBits.Connect]
      },
      {
        id: client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.Connect
        ]
      }
    ];

    if (!category) {
      category = await guild.channels.create({
        name: STATS_CATEGORY_NAME,
        type: ChannelType.GuildCategory,
        permissionOverwrites
      });

      console.log("AVENIX Stats-Kategorie erstellt.");
    }

    // Alte Bots- und Ticket-Stats-Kanäle entfernen
    const oldPrefixes = ["🤖・Bots:", "🎫・Tickets:"];

    for (const channel of [...guild.channels.cache.values()]) {
      if (
        channel.parentId === category.id &&
        channel.type === ChannelType.GuildVoice &&
        oldPrefixes.some(prefix => channel.name.startsWith(prefix))
      ) {
        await channel.delete("AVENIX Stats-System angepasst");
        console.log("Alter Stats-Kanal entfernt:", channel.name);
      }
    }

    const members = guild.memberCount;

    const online = guild.presences.cache.filter(presence => {
      const member = guild.members.cache.get(presence.userId);

      return (
        member &&
        !member.user.bot &&
        ["online", "idle", "dnd"].includes(presence.status)
      );
    }).size;

    const boosts = guild.premiumSubscriptionCount || 0;

    const values = { members, online, boosts };

    for (const stat of STATS_CHANNELS) {
      const channelName = `${stat.prefix} ${values[stat.key]}`;

      let statChannel = guild.channels.cache.find(channel =>
        channel.parentId === category.id &&
        channel.type === ChannelType.GuildVoice &&
        channel.name.startsWith(stat.prefix)
      );

      if (!statChannel) {
        await guild.channels.create({
          name: channelName,
          type: ChannelType.GuildVoice,
          parent: category.id,
          permissionOverwrites
        });

        console.log("Stats-Kanal erstellt:", channelName);
      } else if (statChannel.name !== channelName) {
        await statChannel.setName(channelName);
      }
    }

    console.log("AVENIX Stats aktualisiert:", values);
  } catch (error) {
    console.error("AVENIX Stats Fehler:", error);
  } finally {
    statsUpdating = false;

    if (statsUpdatePending) {
      statsUpdatePending = false;
      scheduleAvenixStats(guild);
    }
  }
}

function scheduleAvenixStats(guild) {
  if (!guild || guild.id !== CONFIG.guildId) return;

  if (statsUpdateTimer) {
    clearTimeout(statsUpdateTimer);
  }

  statsUpdateTimer = setTimeout(() => {
    statsUpdateTimer = null;
    updateAvenixStats(guild);
  }, 10000);
}

// ==========================================
// AVENIX GIVEAWAY SYSTEM
// ==========================================

const GIVEAWAY_FILE = path.join(__dirname, "avenix-giveaways.json");

function loadGiveaways() {
  try {
    if (!fs.existsSync(GIVEAWAY_FILE)) return {};

    const data = JSON.parse(fs.readFileSync(GIVEAWAY_FILE, "utf8"));

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return {};
    }

    for (const [id, giveaway] of Object.entries(data)) {
      if (!giveaway || typeof giveaway !== "object") {
        delete data[id];
        continue;
      }

      giveaway.participants = Array.isArray(giveaway.participants)
        ? giveaway.participants
        : [];
      giveaway.winnerIds = Array.isArray(giveaway.winnerIds)
        ? giveaway.winnerIds
        : [];
      giveaway.ended = Boolean(giveaway.ended);
    }

    return data;
  } catch (error) {
    console.error("Giveaway-Datei Fehler:", error);
    return {};
  }
}

const giveaways = loadGiveaways();
const giveawayTimers = new Map();
const endingGiveaways = new Set();

function saveGiveaways() {
  try {
    fs.writeFileSync(GIVEAWAY_FILE, JSON.stringify(giveaways, null, 2));
  } catch (error) {
    console.error("Giveaway speichern fehlgeschlagen:", error);
  }
}

function buildGiveawayEmbed(giveaway) {
  const embed = new EmbedBuilder()
    .setColor(CONFIG.color)
    .setTitle("🎉 AVENIX | GIVEAWAY")
    .setDescription(
      `**Gewinn:** ${giveaway.prize}\n\n` +
      `**Anzahl der Gewinner:** ${giveaway.winnerCount}\n` +
      `**Teilnehmer:** ${giveaway.participants.length}\n\n` +
      (giveaway.ended
        ? "🔒 **Dieses Giveaway ist beendet.**"
        : `⏰ **Endet:** <t:${Math.floor(giveaway.endsAt / 1000)}:R>`)
    )
    .setFooter({ text: "AVENIX Service • Giveaway System" })
    .setTimestamp();

  if (giveaway.ended) {
    embed.addFields({
      name: "🏆 Gewinner",
      value: giveaway.winnerIds.length
        ? giveaway.winnerIds.map(id => `<@${id}>`).join("\n")
        : "Keine Teilnehmer"
    });
  }

  return embed;
}

function buildGiveawayButton(disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("avenix_giveaway_join")
      .setLabel("Teilnehmen")
      .setEmoji("🎉")
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled)
  );
}

async function endGiveaway(giveawayId) {
  const giveaway = giveaways[giveawayId];

  if (!giveaway || giveaway.ended || endingGiveaways.has(giveawayId)) return;

  endingGiveaways.add(giveawayId);

  try {
    const guild = await client.guilds.fetch(giveaway.guildId);
    const channel = await guild.channels.fetch(giveaway.channelId);

    if (!channel || !channel.isTextBased()) {
      throw new Error("Giveaway-Channel nicht gefunden.");
    }

    const message = await channel.messages.fetch(giveaway.messageId);
    const validParticipants = [];

    for (const userId of [...new Set(giveaway.participants)]) {
      try {
        const member = await guild.members.fetch(userId);
        if (!member.user.bot) validParticipants.push(userId);
      } catch {
        // Nicht mehr vorhandene Mitglieder werden ausgeschlossen.
      }
    }

    for (let i = validParticipants.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [validParticipants[i], validParticipants[j]] =
        [validParticipants[j], validParticipants[i]];
    }

    giveaway.winnerIds = validParticipants.slice(0, giveaway.winnerCount);
    giveaway.participants = validParticipants;
    giveaway.ended = true;

    await message.edit({
      embeds: [buildGiveawayEmbed(giveaway)],
      components: [buildGiveawayButton(true)]
    });

    saveGiveaways();

    if (giveaway.winnerIds.length) {
      await channel.send({
        content:
          `🎉 **Das AVENIX Giveaway ist beendet!**\n\n` +
          `🏆 **Gewinn:** ${giveaway.prize}\n` +
          `🥳 **Gewinner:** ${giveaway.winnerIds.map(id => `<@${id}>`).join(", ")}`,
        allowedMentions: { users: giveaway.winnerIds }
      });
    } else {
      await channel.send(
        `🎉 Das Giveaway für **${giveaway.prize}** ist beendet. Leider gab es keine gültigen Teilnehmer.`
      );
    }

    console.log("Giveaway beendet:", giveawayId);
  } catch (error) {
    console.error("Giveaway-Ende fehlgeschlagen:", error);

    if (!giveaway.ended) {
      const retry = setTimeout(() => {
        giveawayTimers.delete(giveawayId);
        endGiveaway(giveawayId);
      }, 60 * 1000);

      giveawayTimers.set(giveawayId, retry);
    }
  } finally {
    endingGiveaways.delete(giveawayId);
    if (giveaway.ended) giveawayTimers.delete(giveawayId);
  }
}

function scheduleGiveawayEnd(giveawayId) {
  const giveaway = giveaways[giveawayId];

  if (!giveaway || giveaway.ended) return;

  const oldTimer = giveawayTimers.get(giveawayId);
  if (oldTimer) clearTimeout(oldTimer);

  const remaining = giveaway.endsAt - Date.now();

  if (remaining <= 0) {
    endGiveaway(giveawayId);
    return;
  }

  const timer = setTimeout(() => {
    giveawayTimers.delete(giveawayId);
    endGiveaway(giveawayId);
  }, remaining);

  giveawayTimers.set(giveawayId, timer);
}

async function restoreGiveaways() {
  for (const [id, giveaway] of Object.entries(giveaways)) {
    if (!giveaway || giveaway.ended) continue;

    if (!giveaway.guildId || !giveaway.channelId ||
        !giveaway.messageId || !giveaway.endsAt) continue;

    scheduleGiveawayEnd(id);
  }

  console.log("AVENIX Giveaway-System wiederhergestellt.");
}

async function handleCreateGiveaway(interaction) {
  if (!interaction.guild) {
    return interaction.reply({
      content: "Dieser Befehl funktioniert nur auf einem Server.",
      ephemeral: true
    });
  }

  if (!(await hasModeratorRole(interaction))) {
    return interaction.reply({
      content: "Du benötigst die AVENIX Moderationsrolle.",
      ephemeral: true
    });
  }

  const prize = interaction.options.getString("gewinn", true).trim();
  const duration = interaction.options.getInteger("dauer", true);
  const winnerCount = interaction.options.getInteger("gewinner", true);

  if (!prize || prize.length > 200) {
    return interaction.reply({
      content: "Bitte gib einen gültigen Gewinn mit maximal 200 Zeichen an.",
      ephemeral: true
    });
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const giveaway = {
      guildId: interaction.guild.id,
      channelId: interaction.channel.id,
      messageId: null,
      prize,
      winnerCount,
      participants: [],
      winnerIds: [],
      endsAt: Date.now() + duration * 60 * 1000,
      ended: false
    };

    const message = await interaction.channel.send({
      embeds: [buildGiveawayEmbed(giveaway)],
      components: [buildGiveawayButton()]
    });

    giveaway.messageId = message.id;
    giveaways[message.id] = giveaway;
    saveGiveaways();
    scheduleGiveawayEnd(message.id);

    await interaction.editReply({
      content: `🎉 Dein Giveaway wurde gestartet!\n${message.url}`
    });
  } catch (error) {
    console.error("Giveaway-Erstellung fehlgeschlagen:", error);
    await interaction.editReply(
      "Das Giveaway konnte nicht erstellt werden."
    ).catch(() => {});
  }
}

async function joinGiveaway(interaction) {
  const giveaway = giveaways[interaction.message.id];

  if (!giveaway) {
    return interaction.reply({
      content: "Dieses Giveaway wurde nicht gefunden.",
      ephemeral: true
    });
  }

  if (giveaway.ended || giveaway.endsAt <= Date.now()) {
    return interaction.reply({
      content: "Dieses Giveaway ist bereits beendet.",
      ephemeral: true
    });
  }

  if (interaction.user.bot) {
    return interaction.reply({
      content: "Bots können nicht teilnehmen.",
      ephemeral: true
    });
  }

  if (giveaway.participants.includes(interaction.user.id)) {
    return interaction.reply({
      content: "Du nimmst bereits an diesem Giveaway teil! 🎉",
      ephemeral: true
    });
  }

  giveaway.participants.push(interaction.user.id);
  saveGiveaways();

  try {
    await interaction.message.edit({
      embeds: [buildGiveawayEmbed(giveaway)]
    });
  } catch (error) {
    console.error("Giveaway-Nachricht konnte nicht aktualisiert werden:", error);
  }

  return interaction.reply({
    content: "Du nimmst jetzt am AVENIX Giveaway teil! Viel Glück! 💜",
    ephemeral: true
  });
}

// ==========================================
// AVENIX PREISLISTE SYSTEM
// ==========================================

const PRICE_CHANNEL_NAME = "💰・preisliste";
const PRICE_EMBED_TITLE = "💜 AVENIX SERVICE | PREISLISTE";
const PRICE_FILE = path.join(__dirname, "avenix-pricelist.json");

function loadPriceData() {
  try {
    if (!fs.existsSync(PRICE_FILE)) {
      return {};
    }

    const data = JSON.parse(fs.readFileSync(PRICE_FILE, "utf8"));

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return {};
    }

    return data;
  } catch (error) {
    console.error("Preisliste-Datei Fehler:", error);
    return {};
  }
}

const priceData = loadPriceData();

function savePriceData() {
  try {
    fs.writeFileSync(PRICE_FILE, JSON.stringify(priceData, null, 2));
  } catch (error) {
    console.error("Preisliste speichern fehlgeschlagen:", error);
  }
}

function buildPriceListEmbed() {
  return new EmbedBuilder()
    .setColor(CONFIG.color)
    .setTitle(PRICE_EMBED_TITLE)
    .setDescription(
      "Willkommen bei **AVENIX Service**!\n\n" +
      "Hier findest du unsere aktuellen Bot-Systeme und Leistungen."
    )
    .addFields(
      {
        name: "👋 1. WELCOME-SYSTEM",
        value:
          "• Automatische Begrüßung neuer Mitglieder\n" +
          "• Anzeige der Mitgliederanzahl"
      },
      {
        name: "✅ 2. VERIFY-SYSTEM",
        value:
          "• Verifizierungsbutton\n" +
          "• Automatische Rollenvergabe\n" +
          "• Deutsch und Englisch"
      },
      {
        name: "🎫 3. TICKET-SYSTEM",
        value:
          "• Ticket-Kategorien nach Kundenwunsch\n" +
          "• Individuelle Ticket-Auswahl\n" +
          "• Team-Benachrichtigungen\n" +
          "• Ticket-Schließen-Funktion\n" +
          "• Ticket-Logs"
      },
      {
        name: "💡 4. VORSCHLÄGE-SYSTEM",
        value:
          "• Vorschläge einreichen\n" +
          "• Abstimmung mit 👍 und 👎\n" +
          "• Speicherung der Stimmen"
      },
      {
        name: "🛡️ 5. MODERATIONS-SYSTEM",
        value:
          "• /ban und /unban\n" +
          "• /kick und /timeout\n" +
          "• Berechtigungskontrolle"
      },
      {
        name: "📋 6. MOD-LOG-SYSTEM",
        value:
          "• Moderationsaktionen protokollieren\n" +
          "• Wichtige Server-Aktionen erfassen\n" +
          "• Eigener Mod-Log-Kanal"
      },
      {
        name: "📊 7. STATS-SYSTEM",
        value:
          "• Mitglieder- und Online-Anzeige\n" +
          "• Boost-Anzeige\n" +
          "• Automatische Aktualisierung"
      },
      {
        name: "🎉 8. GIVEAWAY-SYSTEM",
        value:
          "• Giveaways mit Gewinn und Laufzeit\n" +
          "• Teilnahme per Button\n" +
          "• Zufällige Gewinner-Auswahl\n" +
          "• Wiederherstellung nach Bot-Neustart"
      },
      {
        name: "⚙️ 9. SLASH-COMMAND-SYSTEM",
        value:
          "• Commands nach Kundenwunsch\n" +
          "• Individuelle Befehle und Funktionen\n" +
          "• Anpassung an den Discord-Server"
      },
      {
        name: "💎 AVENIX BASIS-PAKET",
        value:
          "**15 € einmalig**\n\n" +
          "Alle oben aufgeführten Grundsysteme sind enthalten."
      },
      {
        name: "🔧 EINRICHTUNG & SERVICE",
        value:
          "• Bot wird von mir bereitgestellt\n" +
          "• Einrichtung direkt auf deinem Discord-Server\n" +
          "• Anpassung nach Absprache"
      },
      {
        name: "💰 ZUSATZWÜNSCHE",
        value:
          "• Weitere Systeme kosten extra\n" +
          "• Zusätzliche Commands kosten extra\n" +
          "• Individuelle Anpassungen gegen Aufpreis\n" +
          "• Preise werden vorher abgesprochen"
      }
    )
    .setFooter({
      text: "AVENIX Service • Dein Discord. Deine Systeme."
    })
    .setTimestamp();
}

async function getPriceListChannel(guild) {
  const channels = await guild.channels.fetch();

  return channels.find(channel =>
    channel &&
    channel.type === ChannelType.GuildText &&
    channel.name === PRICE_CHANNEL_NAME
  );
}

async function findPriceListMessage(channel) {
  // Zuerst die gespeicherte Nachrichten-ID versuchen.
  const savedMessageId = priceData.messageId;

  if (savedMessageId) {
    const savedMessage = await channel.messages
      .fetch(savedMessageId)
      .catch(() => null);

    if (
      savedMessage &&
      savedMessage.author.id === client.user.id
    ) {
      return savedMessage;
    }
  }

  // Falls keine gespeicherte Nachricht vorhanden ist,
  // die letzten 100 Nachrichten durchsuchen.
  const messages = await channel.messages.fetch({ limit: 100 });

  return messages.find(message =>
    message.author.id === client.user.id &&
    message.embeds.some(embed => embed.title === PRICE_EMBED_TITLE)
  ) || null;
}

async function updatePriceList(interaction) {
  if (!interaction.guild) {
    return interaction.reply({
      content: "Dieser Befehl funktioniert nur auf einem Server.",
      ephemeral: true
    });
  }

  const member = await interaction.guild.members.fetch(interaction.user.id);

  if (
    !member.permissions.has(PermissionFlagsBits.Administrator) &&
    interaction.guild.ownerId !== interaction.user.id
  ) {
    return interaction.reply({
      content: "Nur Administratoren dürfen die Preisliste verwalten.",
      ephemeral: true
    });
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const channel = await getPriceListChannel(interaction.guild);

    if (!channel) {
      return interaction.editReply(
        "Der Kanal 💰・preisliste wurde nicht gefunden. Bitte prüfe den Kanalnamen."
      );
    }

    const existing = await findPriceListMessage(channel);
    const embed = buildPriceListEmbed();

    if (existing) {
      await existing.edit({
        embeds: [embed],
        components: []
      });

      priceData.messageId = existing.id;
      priceData.channelId = channel.id;
      savePriceData();

      return interaction.editReply(
        "💜 Die bestehende Preisliste wurde erfolgreich aktualisiert!"
      );
    }

    const message = await channel.send({
      embeds: [embed]
    });

    priceData.messageId = message.id;
    priceData.channelId = channel.id;
    savePriceData();

    return interaction.editReply(
      `💜 Die dauerhafte Preisliste wurde erstellt!\n${message.url}`
    );
  } catch (error) {
    console.error("Preisliste-Fehler:", error);

    return interaction.editReply(
      "Die Preisliste konnte nicht erstellt oder aktualisiert werden. Prüfe bitte die Bot-Berechtigungen."
    ).catch(() => {});
  }
}

async function showPriceList(interaction) {
  if (!interaction.guild) {
    return interaction.reply({
      content: "Dieser Befehl funktioniert nur auf einem Server.",
      ephemeral: true
    });
  }

  try {
    const channel = await getPriceListChannel(interaction.guild);

    if (!channel) {
      return interaction.reply({
        content: "Der Preisliste-Kanal wurde nicht gefunden.",
        ephemeral: true
      });
    }

    const existing = await findPriceListMessage(channel);

    if (!existing) {
      return interaction.reply({
        content: "Die Preisliste wurde noch nicht eingerichtet.",
        ephemeral: true
      });
    }

    return interaction.reply({
      content: `💜 Hier findest du unsere Preisliste: ${existing.url}`,
      ephemeral: true
    });
  } catch (error) {
    console.error("Preisliste-Anzeige Fehler:", error);

    return interaction.reply({
      content: "Die Preisliste konnte nicht geladen werden.",
      ephemeral: true
    }).catch(() => {});
  }
}
// =====================================
// AVENIX CHANGELOG SYSTEM
// =====================================

const CHANGELOG_CHANNEL_NAME = "📋｜changelogs";
const CHANGELOG_FILE = path.join(__dirname, "avenix-changelogs.json");

function loadChangelogData() {
  try {
    const data = JSON.parse(fs.readFileSync(CHANGELOG_FILE, "utf8"));

    return {
      lastNumber: Number.isInteger(data.lastNumber)
        ? data.lastNumber
        : 0
    };
  } catch {
    return { lastNumber: 0 };
  }
}

function saveChangelogData(data) {
  fs.writeFileSync(
    CHANGELOG_FILE,
    JSON.stringify(data, null, 2),
    "utf8"
  );
}

async function getChangelogChannel(guild) {
  const channels = await guild.channels.fetch();

  let channel = channels.find(
    c =>
      c.name === CHANGELOG_CHANNEL_NAME &&
      c.type === ChannelType.GuildText
  );

  if (!channel) {
    channel = await guild.channels.create({
      name: CHANGELOG_CHANNEL_NAME,
      type: ChannelType.GuildText,
      topic: "Offizielle AVENIX Service Changelogs"
    });
  }

  return channel;
}

async function handleChangelogCommand(interaction) {
  if (!interaction.inGuild()) {
    return interaction.reply({
      content: "❌ Dieser Befehl funktioniert nur auf dem Server.",
      ephemeral: true
    });
  }

  const member = await interaction.guild.members.fetch(
    interaction.user.id
  );

  if (!member.roles.cache.has(CONFIG.adminRole)) {
    return interaction.reply({
      content: "❌ Du hast keine Berechtigung für diesen Befehl.",
      ephemeral: true
    });
  }

  const title = interaction.options.getString("titel", true);
  const description = interaction.options.getString("beschreibung", true);

  await interaction.deferReply({ ephemeral: true });

  try {
    const channel = await getChangelogChannel(interaction.guild);
    const data = loadChangelogData();
    const nextNumber = data.lastNumber + 1;
    const number = String(nextNumber).padStart(3, "0");

    const embed = new EmbedBuilder()
      .setColor(0x9410d1)
      .setTitle(`📋 CHANGELOG #${number}`)
      .setDescription(`**${title}**\n\n${description}`)
      .addFields({
        name: "📦 Update",
        value: `Version #${number}`
      })
      .setFooter({
        text: "AVENIX Service • Changelog-System"
      })
      .setTimestamp();

    const message = await channel.send({
      embeds: [embed]
    });

    data.lastNumber = nextNumber;
    saveChangelogData(data);

    return interaction.editReply(
      `✅ Changelog #${number} wurde veröffentlicht!\n${message.url}`
    );
  } catch (error) {
    console.error("Changelog-Fehler:", error);

    return interaction.editReply(
      "❌ Der Changelog konnte nicht veröffentlicht werden. Prüfe die Bot-Berechtigungen."
    );
  }
}


o// ==========================================
// SLASH COMMANDS REGISTRIEREN
// ==========================================

async function registerCommands() {
  const commands = [
    new SlashCommandBuilder()
  .setName("changelog")
  .setDescription("Veröffentlicht einen neuen AVENIX Changelog.")
  .addStringOption(option =>
    option
      .setName("titel")
      .setDescription("Titel des Updates")
      .setRequired(true)
      .setMaxLength(150)
  )
  .addStringOption(option =>
    option
      .setName("beschreibung")
      .setDescription("Beschreibung des Updates")
      .setRequired(true)
      .setMaxLength(4000)
  ),
    new SlashCommandBuilder()
      .setName("vorschlag-panel")
      .setDescription("Erstellt oder aktualisiert das AVENIX Vorschlags-Panel.")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    new SlashCommandBuilder()
      .setName("ban")
      .setDescription("Bannt einen Benutzer vom Server.")
      .addUserOption(option =>
        option.setName("user").setDescription("Benutzer, der gebannt werden soll").setRequired(true)
      )
      .addStringOption(option =>
        option.setName("grund").setDescription("Grund für den Bann").setMaxLength(400).setRequired(false)
      ),

    new SlashCommandBuilder()
      .setName("unban")
      .setDescription("Entbannt einen Benutzer.")
      .addStringOption(option =>
        option.setName("user_id").setDescription("Discord-ID des Benutzers").setRequired(true)
      )
      .addStringOption(option =>
        option.setName("grund").setDescription("Grund für den Unban").setMaxLength(400).setRequired(false)
      ),

    new SlashCommandBuilder()
      .setName("kick")
      .setDescription("Kickt einen Benutzer vom Server.")
      .addUserOption(option =>
        option.setName("user").setDescription("Benutzer, der gekickt werden soll").setRequired(true)
      )
      .addStringOption(option =>
        option.setName("grund").setDescription("Grund für den Kick").setMaxLength(400).setRequired(false)
      ),

    new SlashCommandBuilder()
      .setName("timeout")
      .setDescription("Gibt einem Benutzer einen Timeout.")
      .addUserOption(option =>
        option.setName("user").setDescription("Benutzer für den Timeout").setRequired(true)
      )
      .addIntegerOption(option =>
        option.setName("minuten").setDescription("Dauer in Minuten (1 bis 40320)")
          .setMinValue(1).setMaxValue(40320).setRequired(true)
      )
      .addStringOption(option =>
        option.setName("grund").setDescription("Grund für den Timeout").setMaxLength(400).setRequired(false)
      ),

    new SlashCommandBuilder()
      .setName("giveaway")
      .setDescription("Startet ein AVENIX Giveaway.")
      .addStringOption(option =>
        option.setName("gewinn")
          .setDescription("Was kann gewonnen werden?")
          .setMaxLength(200)
          .setRequired(true)
      )
      .addIntegerOption(option =>
        option.setName("dauer")
          .setDescription("Dauer in Minuten (1 bis 20160)")
          .setMinValue(1)
          .setMaxValue(20160)
          .setRequired(true)
      )
      .addIntegerOption(option =>
        option.setName("gewinner")
          .setDescription("Anzahl der Gewinner (1 bis 20)")
          .setMinValue(1)
          .setMaxValue(20)
          .setRequired(true)
      ),

    // ========================================
    // PREISLISTE COMMANDS
    // ========================================

    new SlashCommandBuilder()
      .setName("preisliste-setup")
      .setDescription("Erstellt die dauerhafte AVENIX Preisliste.")
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    new SlashCommandBuilder()
      .setName("preisliste-update")
      .setDescription("Aktualisiert die bestehende AVENIX Preisliste.")
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    new SlashCommandBuilder()
      .setName("preisliste")
      .setDescription("Zeigt den Link zur AVENIX Preisliste.")
  ];

  const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);

  try {
    if (!client.application) {
      throw new Error("Discord Application wurde nicht geladen.");
    }

    await rest.put(
      Routes.applicationGuildCommands(client.application.id, CONFIG.guildId),
      { body: commands.map(command => command.toJSON()) }
    );

    console.log("--------------------------------");
    console.log("AVENIX SLASH COMMANDS REGISTRIERT");
    console.log("/ban");
    console.log("/unban");
    console.log("/kick");
    console.log("/timeout");
    console.log("/vorschlag-panel");
    console.log("/giveaway");
    console.log("/preisliste-setup");
    console.log("/preisliste-update");
    console.log("/preisliste");
    console.log("Server:", CONFIG.guildId);
    console.log("--------------------------------");
  } catch (error) {
    console.error("Slash-Command-Registrierung fehlgeschlagen:", error);
  }
}

// ==========================================
// INTERACTION SYSTEM
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
     if (interaction.commandName === "changelog") {
  return handleChangelogCommand(interaction);
}
       if (interaction.commandName === "vorschlag-panel") {
        const success = await createSuggestionPanel();
try {
  const changelogGuild = client.guilds.cache.get(CONFIG.guildId);

  if (changelogGuild) {
    await getChangelogChannel(changelogGuild);
    console.log("AVENIX Changelog-Kanal ist bereit.");
  }
} catch (error) {
  console.error("Changelog-Kanal konnte nicht erstellt werden:", error);
}
        return interaction.reply({
          content: success
            ? "Das AVENIX Vorschlags-Panel wurde erstellt bzw. aktualisiert! 💜"
            : "Das Panel konnte nicht erstellt werden.",
          ephemeral: true
        });
      }

      if (interaction.commandName === "ban") return handleBanCommand(interaction);
      if (interaction.commandName === "unban") return handleUnbanCommand(interaction);
      if (interaction.commandName === "kick") return handleKickCommand(interaction);
      if (interaction.commandName === "timeout") return handleTimeoutCommand(interaction);
      if (interaction.commandName === "giveaway") return handleCreateGiveaway(interaction);

      // PREISLISTE BEFEHLE
      if (
        interaction.commandName === "preisliste-setup" ||
        interaction.commandName === "preisliste-update"
      ) {
        return updatePriceList(interaction);
      }

      if (interaction.commandName === "preisliste") {
        return showPriceList(interaction);
      }
    }

    // GIVEAWAY TEILNAHME
    if (interaction.isButton() && interaction.customId === "avenix_giveaway_join") {
      return joinGiveaway(interaction);
    }

    if (interaction.isButton() && interaction.customId === "avenix_suggestion_create") {
      return openSuggestionModal(interaction);
    }

    if (
      interaction.isButton() &&
      (interaction.customId === "avenix_suggestion_language_en" ||
       interaction.customId === "avenix_suggestion_language_de")
    ) {
      suggestionLanguage =
        interaction.customId === "avenix_suggestion_language_en" ? "en" : "de";

      const panel = buildSuggestionPanel(suggestionLanguage);

      await interaction.update({
        embeds: [panel.embed],
        components: panel.components
      });

      return;
    }

    if (interaction.isModalSubmit() && interaction.customId === "avenix_suggestion_modal") {
      return submitSuggestion(interaction);
    }

    if (interaction.isButton() && interaction.customId === "avenix_suggestion_up") {
      return voteSuggestion(interaction, "up");
    }

    if (interaction.isButton() && interaction.customId === "avenix_suggestion_down") {
      return voteSuggestion(interaction, "down");
    }

    if (
      interaction.isButton() &&
      (interaction.customId === "avenix_language_en" ||
       interaction.customId === "avenix_language_de")
    ) {
      const language =
        interaction.customId === "avenix_language_en" ? "en" : "de";

      const panel = buildVerifyPanel(language);

      await interaction.update({
        embeds: [panel.embed],
        components: panel.components
      });

      return;
    }

    if (interaction.isButton() && interaction.customId === "avenix_verify") {
      return verifyMember(interaction);
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "avenix_ticket_select") {
      return createTicket(interaction, interaction.values[0]);
    }

    if (interaction.isButton() && interaction.customId === "avenix_ticket_close") {
      return closeTicket(interaction);
    }
  } catch (error) {
    console.error("Interaction-Fehler:", error);

    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({
        content: "Es ist ein Fehler aufgetreten. Bitte versuche es erneut."
      }).catch(() => {});
    } else if (interaction.isRepliable()) {
      await interaction.reply({
        content: "Es ist ein Fehler aufgetreten.",
        ephemeral: true
      }).catch(() => {});
    }
  }
});

// ==========================================
// BOT READY
// ==========================================

client.once(Events.ClientReady, async () => {
  console.log("--------------------------------");
  console.log(`AVENIX BOT ONLINE: ${client.user.tag}`);
  console.log("--------------------------------");

  console.log("Verbunden mit Servern:");

  client.guilds.cache.forEach(guild => {
    console.log(`${guild.name} | ${guild.id}`);
  });

  await registerCommands();

  // Laufende Giveaways nach Neustart wiederherstellen
  await restoreGiveaways();

  await createTicketPanel();
  await createVerifyPanel();
  await createSuggestionPanel();

  // ========================================
  // AVENIX STATS STARTEN
  // ========================================

  const statsGuild = client.guilds.cache.get(CONFIG.guildId);

  if (statsGuild) {
    await updateAvenixStats(statsGuild, true);

    setInterval(() => {
      updateAvenixStats(statsGuild, true);
    }, 5 * 60 * 1000);

    console.log("AVENIX Stats-System gestartet.");
  } else {
    console.error("AVENIX Stats: Server wurde nicht gefunden.");
  }
});

// ==========================================
// AVENIX STATS EVENTS
// ==========================================

client.on(Events.PresenceUpdate, (_, newPresence) => {
  if (newPresence?.guild) {
    scheduleAvenixStats(newPresence.guild);
  }
});

client.on(Events.GuildMemberAdd, member => {
  scheduleAvenixStats(member.guild);
});

client.on(Events.GuildMemberRemove, member => {
  scheduleAvenixStats(member.guild);
});

// ==========================================
// LOGIN
// ==========================================

if (!process.env.DISCORD_TOKEN) {
  throw new Error(
    "DISCORD_TOKEN fehlt! Bitte bei Railway unter Variables eintragen."
  );
}

client.login(process.env.DISCORD_TOKEN).catch(error => {
  console.error("AVENIX Login-Fehler:", error);
});
