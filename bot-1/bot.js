// ============================================
// نظام التبادل المتكامل - Trading System
// Discord.js v14
// ============================================

const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionsBitField, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const client = new Client({ 
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ] 
});

const TOKEN = 'MTQ4NzM2MjI3NTc2MDI3NTU2Nw.GJsalp.5UNRXLGwUMnejOiWV5RI2ye4qb7-6yj9HlN7Hc';

// ============================================
// إعدادات القنوات
// ============================================
const CONFIG = {
    offersChannelId: '1487360643068592180',
    requestsChannelId: '1487360771607236659',
    logsChannelId: '1487360840901460071',
    adminLogsId: '1487361026025586708',
    
    traderRoleId: '1487361122045530152',
    managerRoleId: '1487361244968255510',
    
    cooldown: 300, // 5 دقائق بين كل عرض
};

// تخزين العروض والطلبات
let offers = new Map();
let requests = new Map();
let cooldowns = new Map();

// ============================================
// إنشاء عرض تبادل جديد (Modal)
// ============================================
async function createOfferModal(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('create_offer_modal')
        .setTitle('🔄 عرض تبادل جديد');

    const itemField = new TextInputBuilder()
        .setCustomId('item')
        .setLabel('🎮 ما العنصر الذي تعرضه؟')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('مثال: سيف أسطوري، 1000 روبوكس، سيارة نادرة')
        .setRequired(true);

    const wantField = new TextInputBuilder()
        .setCustomId('want')
        .setLabel('🎁 ما الذي تريد الحصول عليه؟')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('مثال: 2000 روبوكس، درع ماسي')
        .setRequired(true);

    const detailsField = new TextInputBuilder()
        .setCustomId('details')
        .setLabel('📝 تفاصيل إضافية')
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder('أي تفاصيل إضافية عن العرض...')
        .setRequired(false);

    const row1 = new ActionRowBuilder().addComponents(itemField);
    const row2 = new ActionRowBuilder().addComponents(wantField);
    const row3 = new ActionRowBuilder().addComponents(detailsField);

    modal.addComponents(row1, row2, row3);
    await interaction.showModal(modal);
}

// ============================================
// إنشاء طلب تبادل جديد (Modal)
// ============================================
async function createRequestModal(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('create_request_modal')
        .setTitle('📋 طلب تبادل جديد');

    const wantField = new TextInputBuilder()
        .setCustomId('want')
        .setLabel('🎁 ماذا تريد؟')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('مثال: سيف نادر، 500 روبوكس')
        .setRequired(true);

    const offerField = new TextInputBuilder()
        .setCustomId('offer')
        .setLabel('🔄 ماذا تقدم مقابل ذلك؟')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('مثال: درع أسطوري، 300 روبوكس')
        .setRequired(true);

    const detailsField = new TextInputBuilder()
        .setCustomId('details')
        .setLabel('📝 تفاصيل إضافية')
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder('أي تفاصيل إضافية...')
        .setRequired(false);

    const row1 = new ActionRowBuilder().addComponents(wantField);
    const row2 = new ActionRowBuilder().addComponents(offerField);
    const row3 = new ActionRowBuilder().addComponents(detailsField);

    modal.addComponents(row1, row2, row3);
    await interaction.showModal(modal);
}

// ============================================
// نشر عرض في قناة العروض
// ============================================
async function postOffer(interaction, item, want, details) {
    const offerId = Date.now().toString();
    const channel = interaction.guild.channels.cache.get(CONFIG.offersChannelId);
    
    const embed = new EmbedBuilder()
        .setColor(0x2b2d31)
        .setTitle('🔄 عرض تبادل جديد')
        .setDescription(`**${interaction.user}** يقدم عرضاً للتبادل`)
        .addFields(
            { name: '🎮 يعرض', value: `\`\`\`${item}\`\`\``, inline: true },
            { name: '🎁 يريد', value: `\`\`\`${want}\`\`\``, inline: true }
        )
        .setFooter({ text: `العرض ID: ${offerId} | تاريخ: ${new Date().toLocaleDateString('ar')}` })
        .setTimestamp();

    if (details && details.trim() !== '') {
        embed.addFields({ name: '📝 تفاصيل', value: details, inline: false });
    }

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`accept_offer_${offerId}`)
                .setLabel('✅ قبول العرض')
                .setStyle(ButtonStyle.Success)
                .setEmoji('✅'),
            new ButtonBuilder()
                .setCustomId(`negotiate_offer_${offerId}`)
                .setLabel('💬 تفاوض')
                .setStyle(ButtonStyle.Primary)
                .setEmoji('💬'),
            new ButtonBuilder()
                .setCustomId(`report_offer_${offerId}`)
                .setLabel('⚠️ إبلاغ')
                .setStyle(ButtonStyle.Danger)
                .setEmoji('⚠️')
        );

    const message = await channel.send({ embeds: [embed], components: [row] });
    
    offers.set(offerId, {
        id: offerId,
        userId: interaction.user.id,
        messageId: message.id,
        item: item,
        want: want,
        details: details,
        createdAt: Date.now()
    });
    
    await interaction.reply({ content: `✅ تم نشر عرضك بنجاح في <#${CONFIG.offersChannelId}>`, ephemeral: true });
}

// ============================================
// نشر طلب في قناة الطلبات
// ============================================
async function postRequest(interaction, want, offer, details) {
    const requestId = Date.now().toString();
    const channel = interaction.guild.channels.cache.get(CONFIG.requestsChannelId);
    
    const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle('📋 طلب تبادل جديد')
        .setDescription(`**${interaction.user}** يبحث عن تبادل`)
        .addFields(
            { name: '🎁 يريد', value: `\`\`\`${want}\`\`\``, inline: true },
            { name: '🔄 يقدم', value: `\`\`\`${offer}\`\`\``, inline: true }
        )
        .setFooter({ text: `الطلب ID: ${requestId} | تاريخ: ${new Date().toLocaleDateString('ar')}` })
        .setTimestamp();

    if (details && details.trim() !== '') {
        embed.addFields({ name: '📝 تفاصيل', value: details, inline: false });
    }

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`accept_request_${requestId}`)
                .setLabel('✅ يمكنني المساعدة')
                .setStyle(ButtonStyle.Success)
                .setEmoji('✅'),
            new ButtonBuilder()
                .setCustomId(`report_request_${requestId}`)
                .setLabel('⚠️ إبلاغ')
                .setStyle(ButtonStyle.Danger)
                .setEmoji('⚠️')
        );

    const message = await channel.send({ embeds: [embed], components: [row] });
    
    requests.set(requestId, {
        id: requestId,
        userId: interaction.user.id,
        messageId: message.id,
        want: want,
        offer: offer,
        details: details,
        createdAt: Date.now()
    });
    
    await interaction.reply({ content: `✅ تم نشر طلبك بنجاح في <#${CONFIG.requestsChannelId}>`, ephemeral: true });
}

// ============================================
// قبول عرض (إنشاء غرفة تفاوض)
// ============================================
async function acceptOffer(interaction, offerId) {
    const offer = offers.get(offerId);
    if (!offer) {
        return interaction.reply({ content: '❌ هذا العرض غير موجود أو تم حذفه.', ephemeral: true });
    }
    
    const offerer = await interaction.guild.members.fetch(offer.userId);
    const accepter = interaction.member;
    
    if (offerer.id === accepter.id) {
        return interaction.reply({ content: '❌ لا يمكنك قبول عرضك الخاص!', ephemeral: true });
    }
    
    // إنشاء قناة تفاوض خاصة
    const category = interaction.guild.channels.cache.find(c => c.name === '┊قاعة-التبادل');
    const channelName = `تبادل-${offerer.user.username}-${accepter.user.username}`;
    
    const tradeChannel = await interaction.guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
        parent: category?.id,
        permissionOverwrites: [
            {
                id: interaction.guild.id,
                deny: [PermissionsBitField.Flags.ViewChannel],
            },
            {
                id: offerer.id,
                allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory],
            },
            {
                id: accepter.id,
                allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory],
            },
            {
                id: CONFIG.managerRoleId,
                allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory],
            }
        ]
    });
    
    const tradeEmbed = new EmbedBuilder()
        .setColor(0x2b2d31)
        .setTitle('🔄 غرفة تبادل')
        .setDescription(`**${offerer.user.tag}** و **${accepter.user.tag}**`)
        .addFields(
            { name: '🎮 العرض', value: `\`\`\`${offer.item}\`\`\``, inline: true },
            { name: '🎁 المطلوب', value: `\`\`\`${offer.want}\`\`\``, inline: true }
        )
        .setFooter({ text: 'توصلوا إلى اتفاق؟ اضغط على زر الإكمال' })
        .setTimestamp();
    
    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`complete_trade_${offerId}`)
                .setLabel('✅ إتمام الصفقة')
                .setStyle(ButtonStyle.Success)
                .setEmoji('✅'),
            new ButtonBuilder()
                .setCustomId(`cancel_trade_${offerId}`)
                .setLabel('❌ إلغاء الصفقة')
                .setStyle(ButtonStyle.Danger)
                .setEmoji('❌'),
            new ButtonBuilder()
                .setCustomId(`report_trade_${offerId}`)
                .setLabel('⚠️ الإبلاغ عن مشكلة')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('⚠️')
        );
    
    await tradeChannel.send({
        content: `${offerer} | ${accepter}`,
        embeds: [tradeEmbed],
        components: [row]
    });
    
    // تحديث العرض الأصلي
    const originalMessage = await interaction.guild.channels.cache.get(CONFIG.offersChannelId)?.messages.fetch(offer.messageId);
    if (originalMessage) {
        const disabledRow = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId(`accepted_${offerId}`)
                    .setLabel('✅ تم القبول')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('✅')
                    .setDisabled(true),
                new ButtonBuilder()
                    .setCustomId(`negotiate_offer_${offerId}`)
                    .setLabel('💬 تفاوض')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(true),
                new ButtonBuilder()
                    .setCustomId(`report_offer_${offerId}`)
                    .setLabel('⚠️ إبلاغ')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(true)
            );
        await originalMessage.edit({ components: [disabledRow] });
    }
    
    await interaction.reply({ content: `✅ تم إنشاء غرفة تفاوض: ${tradeChannel}`, ephemeral: true });
}

// ============================================
// إتمام الصفقة
// ============================================
async function completeTrade(interaction, offerId) {
    const offer = offers.get(offerId);
    if (!offer) return;
    
    const offerer = await interaction.guild.members.fetch(offer.userId);
    const channel = interaction.channel;
    
    // تسجيل الصفقة
    const logsChannel = interaction.guild.channels.cache.get(CONFIG.logsChannelId);
    if (logsChannel) {
        const logEmbed = new EmbedBuilder()
            .setColor(0x00ff00)
            .setTitle('✅ صفقة مكتملة')
            .addFields(
                { name: 'البائع', value: offerer.user.tag, inline: true },
                { name: 'المشتري', value: interaction.user.tag, inline: true },
                { name: 'العنصر', value: offer.item, inline: true },
                { name: 'المقابل', value: offer.want, inline: true },
                { name: 'التاريخ', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
            )
            .setTimestamp();
        await logsChannel.send({ embeds: [logEmbed] });
    }
    
    // إعطاء دور Trader للمشاركين
    const traderRole = interaction.guild.roles.cache.get(CONFIG.traderRoleId);
    if (traderRole) {
        await offerer.roles.add(traderRole).catch(() => {});
        await interaction.member.roles.add(traderRole).catch(() => {});
    }
    
    // إغلاق القناة
    await channel.send({ content: '✅ **تم إتمام الصفقة بنجاح!** سيتم إغلاق هذه القناة خلال 10 ثوانٍ.' });
    
    setTimeout(async () => {
        await channel.delete();
        offers.delete(offerId);
    }, 10000);
    
    await interaction.reply({ content: '✅ تم إتمام الصفقة بنجاح!', ephemeral: true });
}

// ============================================
// لوحة التحكم الرئيسية
// ============================================
async function sendControlPanel(channel) {
    const embed = new EmbedBuilder()
        .setColor(0x2b2d31)
        .setTitle('🔄 نظام التبادل | Trading System')
        .setDescription('مرحباً بك في نظام التبادل! استخدم الأزرار أدناه لنشر عرض أو طلب.')
        .addFields(
            { name: '📌 القوانين', value: '1. كن محترماً في التعامل\n2. لا تقدم عروضاً وهمية\n3. استخدم غرف التفاوض للإتفاق\n4. أي نزاع يتم حله من قبل الإدارة', inline: false },
            { name: '🔄 العروض', value: `اعرض عنصراً لديك مقابل ما تريد\n<#${CONFIG.offersChannelId}>`, inline: true },
            { name: '📋 الطلبات', value: `اطلب عنصراً تريده مقابل ما تقدم\n<#${CONFIG.requestsChannelId}>`, inline: true }
        )
        .setFooter({ text: 'تم إنشاء النظام بواسطة SDD7x' })
        .setTimestamp();

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('create_offer')
                .setLabel('➕ عرض جديد')
                .setStyle(ButtonStyle.Success)
                .setEmoji('➕'),
            new ButtonBuilder()
                .setCustomId('create_request')
                .setLabel('📋 طلب جديد')
                .setStyle(ButtonStyle.Primary)
                .setEmoji('📋'),
            new ButtonBuilder()
                .setCustomId('my_trades')
                .setLabel('📊 عروضي')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('📊')
        );

    await channel.send({ embeds: [embed], components: [row] });
}

// ============================================
// أحداث البوت
// ============================================
client.once('ready', async () => {
    console.log(`✅ Trading System Online as ${client.user.tag}`);
    
    const channel = client.channels.cache.get(CONFIG.offersChannelId);
    if (channel) {
        const messages = await channel.messages.fetch();
        if (messages.size === 0) {
            await sendControlPanel(channel);
        }
    }
});

// التعامل مع الأزرار
client.on('interactionCreate', async (interaction) => {
    if (interaction.isButton()) {
        if (interaction.customId === 'create_offer') {
            await createOfferModal(interaction);
        }
        else if (interaction.customId === 'create_request') {
            await createRequestModal(interaction);
        }
        else if (interaction.customId === 'my_trades') {
            const userOffers = Array.from(offers.values()).filter(o => o.userId === interaction.user.id);
            const embed = new EmbedBuilder()
                .setColor(0x2b2d31)
                .setTitle(`📊 عروض ${interaction.user.username}`)
                .setDescription(userOffers.length === 0 ? 'لا توجد عروض حالياً' : '')
                .setTimestamp();
            
            userOffers.forEach(offer => {
                embed.addFields({ name: offer.item, value: `يريد: ${offer.want}\nID: ${offer.id}`, inline: true });
            });
            
            await interaction.reply({ embeds: [embed], ephemeral: true });
        }
        else if (interaction.customId.startsWith('accept_offer_')) {
            const offerId = interaction.customId.split('_')[2];
            await acceptOffer(interaction, offerId);
        }
        else if (interaction.customId.startsWith('complete_trade_')) {
            const offerId = interaction.customId.split('_')[2];
            await completeTrade(interaction, offerId);
        }
        else if (interaction.customId.startsWith('cancel_trade_')) {
            await interaction.reply({ content: '❌ تم إلغاء الصفقة. سيتم حذف هذه القناة.', ephemeral: true });
            setTimeout(() => interaction.channel.delete(), 3000);
        }
    }
    
    if (interaction.isModalSubmit()) {
        if (interaction.customId === 'create_offer_modal') {
            const item = interaction.fields.getTextInputValue('item');
            const want = interaction.fields.getTextInputValue('want');
            const details = interaction.fields.getTextInputValue('details');
            
            // التحقق من الكول داون
            if (cooldowns.has(interaction.user.id)) {
                const remaining = Math.ceil((cooldowns.get(interaction.user.id) - Date.now()) / 1000);
                if (remaining > 0) {
                    return interaction.reply({ content: `⏳ يرجى الانتظار ${remaining} ثانية قبل نشر عرض جديد.`, ephemeral: true });
                }
            }
            
            await postOffer(interaction, item, want, details);
            cooldowns.set(interaction.user.id, Date.now() + CONFIG.cooldown * 1000);
        }
        
        if (interaction.customId === 'create_request_modal') {
            const want = interaction.fields.getTextInputValue('want');
            const offer = interaction.fields.getTextInputValue('offer');
            const details = interaction.fields.getTextInputValue('details');
            
            await postRequest(interaction, want, offer, details);
        }
    }
});

client.login(TOKEN);