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