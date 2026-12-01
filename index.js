
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ChannelType,
  PermissionsBitField
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ]
});

// ======================================
// AVENIX KONFIGURATION
// ======================================

const COLOR = '#9410d1';

const CONFIG = {
  ticketPanelChannel: '1572968883793432611',
  teamRole: '1573762731713237042',
  ticketLogChannel: '1573851855979544586',
  welcomeChannel: '1572968883281993869',

  ticketBanner:
    'https://cdn.discordapp.com/attachments/1573860865868824647/1577312074147561594/1CA31AF0-D053-414E-B2A2-52EFA4613597.png',

  welcomeBanner:
    'https://cdn.discordapp.com/attachments/1573860865868824647/1577316370750898356/684874AE-7892-493D-846F-F595104931BA.png'
};

const categories = {
  partner: {
    label: 'Partner Ticket',
    emoji: '🤝',
    description: 'Partnerschaft anfragen',
    categoryId: '1572968884120592432',
    message: 'Beschreibe bitte deine Partnerschaftsanfrage.'
  },
  support: {
    label: 'Support Ticket',
    emoji: '🎧',
    description: 'Du benötigst Hilfe?',
    categoryId: '1572968884120592433',
    message: 'Beschreibe bitte dein Anliegen.'
  },
  order: {
    label: 'Bestellung',
    emoji: '🛒',
    description: 'Eine Bestellung aufgeben',
    categoryId: '1572968884250746951',
    message: 'Beschreibe bitte deine gewünschte Bestellung.'
  },
  team: {
    label: 'Team Ticket',
    emoji: '👥',
    description: 'Kontakt mit dem Team',
    categoryId: '1572968884389154847',
    message: 'Beschreibe bitte dein Anliegen an das Team.'
  },
  other: {
    label: 'Sonstiges',
    emoji: '💬',
    description: 'Sonstige Anfragen',
    categoryId: '1572968884250746955',
    message: 'Beschreibe bitte dein Anliegen.'
  }
};

// ======================================
// TICKET PANEL
// ======================================

function createTicketEmbed() {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle('AVENIX SERVICE | TICKET SYSTEM')
    .setDescription(
      '## Willkommen bei AVENIX Service! 💜\n\n' +
      'Du benötigst Hilfe oder möchtest unseren Service nutzen?\n\n' +
      'Wähle unten die passende Ticket-Kategorie aus. ' +
      'Unser Team kümmert sich schnellstmöglich um dein Anliegen.\n\n' +
      '━━━━━━━━━━━━━━━━━━━━\n\n' +
      '🤝 **Partnerschaften**\n' +
      '🎧 **Support**\n' +
      '🛒 **Bestellungen**\n' +
      '👥 **Team-Anfragen**\n' +
      '💬 **Sonstige Anliegen**\n\n' +
      '━━━━━━━━━━━━━━━━━━━━\n\n' +
      'Wähle deine Kategorie im Menü unter dieser Nachricht.'
    )
    .setImage(CONFIG.ticketBanner)
    .setFooter({
      text: 'AVENIX SERVICE • TICKET SYSTEM'
    })
    .setTimestamp();
}

function createTicketMenu() {
  const menu = new StringSelectMenuBuilder()
    .setCustomId('avenix_ticket_select')
    .setPlaceholder('🎫 Wähle deine Ticket-Kategorie')
    .addOptions(
      Object.entries(categories).map(([key, value]) => ({
        label: value.label,
        description: value.description,
        emoji: value.emoji,
        value: key
      }))
    );

  return new ActionRowBuilder().addComponents(menu);
}

// ======================================
// BOT START
// ======================================

client.once('ready', async () => {
  console.log(`AVENIX SYSTEM online als ${client.user.tag}`);

  try {
    const channel = await client.channels.fetch(
      CONFIG.ticketPanelChannel
    ).catch(() => null);

    if (!channel || !channel.isTextBased() ||
        !channel.messages) {
      console.error('Ticket-Panel-Channel nicht gefunden.');
      return;
    }

    const messages = await channel.messages.fetch({
      limit: 50
    });

    const oldPanel = messages.find(message =>
      message.author.id === client.user.id &&
      message.embeds.some(embed =>
        embed.footer?.text ===
        'AVENIX SERVICE • TICKET SYSTEM'
      )
    );

    const panelData = {
      embeds: [createTicketEmbed()],
      components: [createTicketMenu()]
    };

    if (oldPanel) {
      await oldPanel.edit(panelData);
      console.log('AVENIX Ticket-Panel aktualisiert.');
    } else {
      await channel.send(panelData);
      console.log('AVENIX Ticket-Panel erstellt.');
    }

  } catch (error) {
    console.error('Ticket-Panel-Fehler:', error);
  }
});

client.on('error', error => {
  console.error('Discord Client Fehler:', error);
});

// ======================================
// WILLKOMMENS-SYSTEM
// ======================================

client.on('guildMemberAdd', async member => {
  try {
    const channel = await member.guild.channels.fetch(
      CONFIG.welcomeChannel
    ).catch(() => null);

    if (!channel || !channel.isTextBased()) return;

    const welcomeEmbed = new EmbedBuilder()
      .setColor(COLOR)
      .setTitle('💜 WILLKOMMEN BEI AVENIX SERVICE')
      .setDescription(
        `Hey ${member}!\n\n` +
        'Herzlich willkommen auf unserem Discord-Server!\n\n' +
        'Wir freuen uns, dass du dabei bist. ' +
        'Schau dich in Ruhe um und lerne unsere Community kennen.\n\n' +
        `👤 **Mitglied:** ${member.user.username}\n` +
        `👥 **Mitglieder insgesamt:** ${member.guild.memberCount}\n\n` +
        'Viel Spaß bei AVENIX Service! 💜'
      )
      .setThumbnail(member.user.displayAvatarURL())
      .setImage(CONFIG.welcomeBanner)
      .setFooter({
        text: 'AVENIX Service • Willkommen'
      })
      .setTimestamp();

    await channel.send({
      embeds: [welcomeEmbed]
    });

  } catch (error) {
    console.error('Willkommens-Fehler:', error);
  }
});

// ======================================
// INTERACTIONS
// ======================================

client.on('interactionCreate', async interaction => {
  try {

    // TICKET ERSTELLEN
    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === 'avenix_ticket_select'
    ) {
      await interaction.deferReply({
        ephemeral: true
      });

      const guild = interaction.guild;
      const user = interaction.user;
      const selected = interaction.values[0];
      const category = categories[selected];

      if (!guild || !category) {
        return interaction.editReply(
          'Ungültige Ticket-Kategorie.'
        );
      }

      const existingChannels = await guild.channels.fetch();

      const existingTicket = existingChannels.find(channel =>
        channel.type === ChannelType.GuildText &&
        channel.topic === `avenix-ticket:${user.id}:${selected}`
      );

      if (existingTicket) {
        return interaction.editReply(
          `Du hast bereits ein Ticket: ${existingTicket}`
        );
      }

      const ticketCategory = await guild.channels.fetch(
        category.categoryId
      ).catch(() => null);

      if (
        !ticketCategory ||
        ticketCategory.type !== ChannelType.GuildCategory
      ) {
        return interaction.editReply(
          'Die Ticket-Kategorie wurde nicht gefunden.'
        );
      }

      const teamRole = await guild.roles.fetch(
        CONFIG.teamRole
      ).catch(() => null);

      if (!teamRole) {
        return interaction.editReply(
          'Die Team-Rolle wurde nicht gefunden.'
        );
      }

      const safeUsername = user.username
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '')
        .slice(0, 80) || 'user';

      const ticketChannel = await guild.channels.create({
        name: `${selected}-${safeUsername}`,
        type: ChannelType.GuildText,
        parent: category.categoryId,
        topic: `avenix-ticket:${user.id}:${selected}`,

        permissionOverwrites: [
          {
            id: guild.roles.everyone.id,
            deny: [
              PermissionsBitField.Flags.ViewChannel
            ]
          },
          {
            id: user.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ReadMessageHistory,
              PermissionsBitField.Flags.AttachFiles,
              PermissionsBitField.Flags.EmbedLinks
            ]
          },
          {
            id: teamRole.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ReadMessageHistory,
              PermissionsBitField.Flags.ManageMessages
            ]
          },
          {
            id: client.user.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ReadMessageHistory,
              PermissionsBitField.Flags.ManageChannels
            ]
          }
        ]
      });

      const ticketEmbed = new EmbedBuilder()
        .setColor(COLOR)
        .setTitle(`${category.emoji} ${category.label}`)
        .setDescription(
          `${user}, willkommen in deinem Ticket!\n\n` +
          `${category.message}\n\n` +
          'Unser Team wird sich schnellstmöglich bei dir melden.'
        )
        .setFooter({
          text: 'AVENIX SERVICE • TICKET SYSTEM'
        })
        .setTimestamp();

      const closeButton = new ButtonBuilder()
        .setCustomId('avenix_ticket_close')
        .setLabel('Ticket schließen')
        .setEmoji('🔒')
        .setStyle(ButtonStyle.Danger);

      const row = new ActionRowBuilder()
        .addComponents(closeButton);

      await ticketChannel.send({
        content: `${user} <@&${teamRole.id}>`,
        embeds: [ticketEmbed],
        components: [row]
      });

      return interaction.editReply(
        `💜 Dein Ticket wurde erstellt: ${ticketChannel}`
      );
    }

    // TICKET SCHLIESSEN
    if (
      interaction.isButton() &&
      interaction.customId === 'avenix_ticket_close'
    ) {
      const channel = interaction.channel;
      const guild = interaction.guild;

      if (
        !channel ||
        !channel.topic?.startsWith('avenix-ticket:')
      ) {
        return interaction.reply({
          content: 'Das ist kein gültiges AVENIX-Ticket.',
          ephemeral: true
        });
      }

      const [, creatorId] = channel.topic.split(':');

      const member = await guild.members.fetch(
        interaction.user.id
      ).catch(() => null);

      const isCreator = interaction.user.id === creatorId;
      const isTeam = member?.roles.cache.has(CONFIG.teamRole);

      if (!isCreator && !isTeam) {
        return interaction.reply({
          content: 'Du darfst dieses Ticket nicht schließen.',
          ephemeral: true
        });
      }

      await interaction.deferReply();

      const closedEmbed = new EmbedBuilder()
        .setColor(COLOR)
        .setTitle('🔒 Ticket wird geschlossen')
        .setDescription(
          'Dieses Ticket wird in 5 Sekunden geschlossen.'
        )
        .setTimestamp();

      await interaction.editReply({
        embeds: [closedEmbed],
        components: []
      });

      // TICKET LOGS
      try {
        const logChannel = await guild.channels.fetch(
          CONFIG.ticketLogChannel
        ).catch(() => null);

        if (logChannel && logChannel.isTextBased()) {
          const creator = await client.users.fetch(
            creatorId
          ).catch(() => null);

          const categoryKey = channel.topic.split(':')[2];
          const category = categories[categoryKey];

          const logEmbed = new EmbedBuilder()
            .setColor(COLOR)
            .setTitle('📁 TICKET GESCHLOSSEN')
            .addFields(
              {
                name: '🎫 Ticket',
                value: channel.name,
                inline: true
              },
              {
                name: '📂 Kategorie',
                value: category?.label || 'Unbekannt',
                inline: true
              },
              {
                name: '👤 Ersteller',
                value: creator
                  ? `${creator.tag} (${creator.id})`
                  : creatorId
              },
              {
                name: '🔒 Geschlossen von',
                value: `${interaction.user.tag} (${interaction.user.id})`
              },
              {
                name: '🕒 Erstellt',
                value: `<t:${Math.floor(channel.createdTimestamp / 1000)}:F>`
              },
              {
                name: '🕒 Geschlossen',
                value: `<t:${Math.floor(Date.now() / 1000)}:F>`
              }
            )
            .setFooter({
              text: 'AVENIX SERVICE • TICKET LOGS'
            })
            .setTimestamp();

          await logChannel.send({
            embeds: [logEmbed]
          });
        }

      } catch (error) {
        console.error('Ticket-Log-Fehler:', error);
      }

      setTimeout(async () => {
        await channel.delete(
          'AVENIX Ticket geschlossen'
        ).catch(console.error);
      }, 5000);
    }

  } catch (error) {
    console.error('Interaction-Fehler:', error);

    if (
      interaction.isRepliable() &&
      !interaction.replied &&
      !interaction.deferred
    ) {
      await interaction.reply({
        content: 'Es ist ein Fehler aufgetreten. Bitte informiere das Team.',
        ephemeral: true
      }).catch(() => {});
    }
  }
});

// ======================================
// LOGIN
// ======================================

if (!process.env.DISCORD_TOKEN) {
  console.error('FEHLER: DISCORD_TOKEN fehlt in Railway!');
  process.exit(1);
}

client.login(process.env.DISCORD_TOKEN);
