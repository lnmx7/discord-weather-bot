require('dotenv').config();
const { Client, EmbedBuilder, Events, GatewayIntentBits, REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('weather')
    .setDescription('طقس مدينة الآن')
    .addStringOption((o) => o.setName('city').setDescription('اسم المدينة بالإنجليزي، مثل Riyadh').setMaxLength(60).setRequired(true)),
].map((c) => c.toJSON());

async function fetchWeather(city) {
  const res = await fetch(`https://wttr.in/${encodeURIComponent(city)}?format=j1`, {
    signal: AbortSignal.timeout(8_000),
    headers: { 'user-agent': 'weather-discord-bot/1.0' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const current = data.current_condition?.[0];
  if (!current) throw new Error('no current conditions');
  return { area: data.nearest_area?.[0]?.areaName?.[0]?.value ?? city, current };
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, async (c) => {
  console.log(`Logged in as ${c.user.tag}`);
  const rest = new REST().setToken(process.env.DISCORD_TOKEN);
  const route = process.env.GUILD_ID
    ? Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID)
    : Routes.applicationCommands(process.env.CLIENT_ID);
  await rest.put(route, { body: commands });
  console.log('Slash commands registered');
});

client.on(Events.InteractionCreate, async (i) => {
  if (!i.isChatInputCommand() || i.commandName !== 'weather') return;
  await i.deferReply();
  try {
    const { area, current } = await fetchWeather(i.options.getString('city', true).trim());
    const embed = new EmbedBuilder()
      .setTitle(`الطقس في ${area}`)
      .setColor(0x5865f2)
      .addFields(
        { name: 'الحرارة', value: `${current.temp_C} درجة (تحس كأنها ${current.FeelsLikeC})`, inline: true },
        { name: 'الحالة', value: current.weatherDesc?.[0]?.value ?? '-', inline: true },
        { name: 'الرطوبة', value: `${current.humidity}%`, inline: true },
        { name: 'الرياح', value: `${current.windspeedKmph} كم/س`, inline: true },
      );
    await i.editReply({ embeds: [embed] });
  } catch (err) {
    console.error('Weather lookup failed:', err.message);
    await i.editReply('تعذّر جلب الطقس الآن، جرب بعد قليل.');
  }
});

if (!process.env.DISCORD_TOKEN) throw new Error('ضع DISCORD_TOKEN في ملف .env');
client.login(process.env.DISCORD_TOKEN);
