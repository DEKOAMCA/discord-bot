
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
  Events
} = require("discord.js");

// ==========================================
// AVENIX SERVICE CONFIG
// ==========================================

const CONFIG = {
  color: 0x9410d1,

  welcomeChannel: "1572968883281993869",
  welcomeBanner: "https://media.galaxybot.app/server/1572968882426220576/a2c478a5-20ca-4424-9bb1-8b250666a3a4.png",

  ticketPanelChannel: "1572968883793432611",
  ticketBanner: "https://cdn.discordapp.com/attachments/1573860865868824647/1577312074147561594/1CA31AF0-D053-414E-B2A2-52EFA4613597.png?ex=6b1019d7&is=6b0ec857&hm=8a69cc8d0987eb5353a93042fd6fcc5aed32f6ae106ae53526774bdd909ecf25",

  ticketLogChannel: "1573851855979544586",
  teamRole: "1573762731713237042",

  verifyChannel: "1572968883281993871",
  verifyRole: "1572968882426220578"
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
// CLIENT
// ==========================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ]
});

// ==========================================
// PANEL SYSTEM
// ==========================================

async function ensurePanel(channelId, title, embed, components = []) {
  try {
    const channel = await client.channels.fetch(channelId);

    if (!channel || !channel.isTextBased() || !channel.messages) {
      console.error("Panel-Channel nicht gefunden:", channelId);
      return;
    }

    const messages = await channel.messages.fetch({ limit: 100 });

    const exists = messages.some(message =>
      message.author.id === client.user.id &&
      message.embeds.some(e => e.title === title)
    );

    if (exists) {
      console.log("Panel bereits vorhanden:", title);
      return;
    }

    await channel.send({
      embeds: [embed],
      components
    });

    console.log("Panel erstellt:", title);

  } catch (error) {
    console.error("Panel-Fehler:", title, error.message);
  }
}

// ==========================================
// WILLKOMMEN SYSTEM
// ==========================================

client.on(Events.GuildMemberAdd, async member => {
  try {
    const channel = await client.channels.fetch(
      CONFIG.welcomeChannel
    );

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
        {
          name: "Mitglied",
          value: member.user.tag,
          inline: true
        },
        {
          name: "Mitglieder",
          value: `${member.guild.memberCount}`,
          inline: true
        }
      )
      .setFooter({
        text: "AVENIX Service • Willkommen"
      })
      .setTimestamp();

    await channel.send({
      embeds: [embed]
    });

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
    .setFooter({
      text: "AVENIX Service • Ticket Support"
    });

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

  const row = new ActionRowBuilder().addComponents(menu);

  await ensurePanel(
    CONFIG.ticketPanelChannel,
    "AVENIX SERVICE | TICKETS",
    embed,
    [row]
  );
}

// ==========================================
// VERIFY PANEL
// ==========================================

async function createVerifyPanel() {
  const embed = new EmbedBuilder()
    .setColor(CONFIG.color)
    .setTitle("AVENIX | VERIFY")
    .setDescription(
      "Willkommen bei **AVENIX Service**!\n\n" +
      "Um Zugriff auf unseren Discord-Server zu erhalten, " +
      "musst du dich zuerst verifizieren.\n\n" +
      "Klicke auf den Button unter dieser Nachricht."
    )
    .addFields({
      name: "🛡️ Verifizierung",
      value: "Klicke auf **Verifizieren**, um deine Member-Rolle zu erhalten."
    })
    .setFooter({
      text: "AVENIX Service • Verification System"
    });

  const button = new ButtonBuilder()
    .setCustomId("avenix_verify")
    .setLabel("Verifizieren")
    .setEmoji("🛡️")
    .setStyle(ButtonStyle.Success);

  const row = new ActionRowBuilder().addComponents(button);

  await ensurePanel(
    CONFIG.verifyChannel,
    "AVENIX | VERIFY",
    embed,
    [row]
  );
}

// ==========================================
// TICKET ERSTELLEN
// ==========================================

async function createTicket(interaction, categoryKey) {
  await interaction.deferReply({ ephemeral: true });

  try {
    const guild = interaction.guild;
    const user = interaction.user;
    const category = TICKET_CATEGORIES[categoryKey];

    if (!category) {
      return interaction.editReply(
        "Diese Ticket-Kategorie existiert nicht."
      );
    }

    const channels = await guild.channels.fetch();

    const existing = channels.find(channel =>
      channel &&
      channel.type === ChannelType.GuildText &&
      channel.topic?.includes(`owner:${user.id}`)
    );

    if (existing) {
      return interaction.editReply(
        `Du hast bereits ein offenes Ticket: ${existing}`
      );
    }

    const parent = await guild.channels.fetch(category.categoryId);

    if (!parent || parent.type !== ChannelType.GuildCategory) {
      return interaction.editReply(
        "Die Ticket-Kategorie wurde nicht gefunden."
      );
    }

    const teamRole = await guild.roles.fetch(CONFIG.teamRole);

    if (!teamRole) {
      return interaction.editReply(
        "Die Team-Rolle wurde nicht gefunden."
      );
    }

    const safeName = user.username
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .slice(0, 35);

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
        `Hallo ${user}!\n\n` +
        `${category.message}\n\n` +
        "Unser Team wird sich schnellstmöglich bei dir melden."
      )
      .addFields({
        name: "Ticket-Ersteller",
        value: `${user}`,
        inline: true
      })
      .setFooter({
        text: "AVENIX Service • Support"
      })
      .setTimestamp();

    const closeButton = new ButtonBuilder()
      .setCustomId("avenix_ticket_close")
      .setLabel("Ticket schließen")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger);

    const row = new ActionRowBuilder().addComponents(closeButton);

    await channel.send({
      content: `<@&${CONFIG.teamRole}>`,
      embeds: [embed],
      components: [row],
      allowedMentions: {
        roles: [CONFIG.teamRole]
      }
    });

    await interaction.editReply({
      content: `Dein Ticket wurde erfolgreich erstellt: ${channel}`
    });

  } catch (error) {
    console.error("Ticket-Erstellungsfehler:", error);

    await interaction.editReply({
      content: "Beim Erstellen deines Tickets ist ein Fehler aufgetreten. Bitte informiere das Team."
    });
  }
}

// ==========================================
// INTERACTION SYSTEM
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {

    // VERIFY
    if (
      interaction.isButton() &&
      interaction.customId === "avenix_verify"
    ) {
      await interaction.deferReply({ ephemeral: true });

      const role = await interaction.guild.roles.fetch(
        CONFIG.verifyRole
      );

      if (!role) {
        return interaction.editReply(
          "Die Member-Rolle wurde nicht gefunden."
        );
      }

      const member = await interaction.guild.members.fetch(
        interaction.user.id
      );

      if (member.roles.cache.has(role.id)) {
        return interaction.editReply(
          "Du bist bereits verifiziert! 💜"
        );
      }

      await member.roles.add(role);

      return interaction.editReply(
        "Du hast dich erfolgreich verifiziert! Willkommen bei AVENIX. 💜"
      );
    }

    // TICKET AUSWAHL
    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "avenix_ticket_select"
    ) {
      return createTicket(
        interaction,
        interaction.values[0]
      );
    }

    // TICKET SCHLIESSEN
    if (
      interaction.isButton() &&
      interaction.customId === "avenix_ticket_close"
    ) {
      const channel = interaction.channel;

      if (
        !channel ||
        !channel.topic?.startsWith("AVENIX_TICKET")
      ) {
        return interaction.reply({
          content: "Das ist kein gültiges AVENIX Ticket.",
          ephemeral: true
        });
      }

      const member = await interaction.guild.members.fetch(
        interaction.user.id
      );

      const ownerId = channel.topic.match(/owner:(\d+)/)?.[1];

      const isOwner = interaction.user.id === ownerId;
      const isTeam = member.roles.cache.has(CONFIG.teamRole);
      const isAdmin = member.permissions.has(
        PermissionFlagsBits.Administrator
      );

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

      // TICKET LOG
      try {
        const logChannel = await client.channels.fetch(
          CONFIG.ticketLogChannel
        );

        if (logChannel && logChannel.isTextBased()) {
          const logEmbed = new EmbedBuilder()
            .setColor(CONFIG.color)
            .setTitle("AVENIX | TICKET GESCHLOSSEN")
            .addFields(
              {
                name: "Ticket",
                value: channel.name,
                inline: true
              },
              {
                name: "Ersteller",
                value: ownerId ? `<@${ownerId}>` : "Unbekannt",
                inline: true
              },
              {
                name: "Geschlossen von",
                value: `${interaction.user}`,
                inline: true
              }
            )
            .setTimestamp();

          await logChannel.send({
            embeds: [logEmbed]
          });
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

  await createTicketPanel();
  await createVerifyPanel();
});

// ==========================================
// LOGIN
// ==========================================

if (!process.env.DISCORD_TOKEN) {
  throw new Error(
    "DISCORD_TOKEN fehlt! Bitte bei Railway unter Variables eintragen."
  );
}

client.login(process.env.DISCORD_TOKEN);
