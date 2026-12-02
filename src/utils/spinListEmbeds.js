import { createEmbed } from './embeds.js';
import { SPIN_RARITY_WEIGHTS, getSpinTable, getSpinTypeLabel } from '../config/ocSpin.js';

export function buildSpinListEmbeds(config, type) {
    const table = getSpinTable(config, type);
    if (table.length === 0) {
        return [createEmbed({
            title: `${getSpinTypeLabel(config, type)} Spin List`,
            description: 'No results configured yet.',
            color: '#3498DB',
        })];
    }

    const rarityOrder = Object.keys(SPIN_RARITY_WEIGHTS);
    const rarities = [...new Set(table.map(([rarity]) => rarity))].sort((left, right) => {
        const leftIndex = rarityOrder.indexOf(left);
        const rightIndex = rarityOrder.indexOf(right);
        if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right);
        if (leftIndex === -1) return 1;
        if (rightIndex === -1) return -1;
        return leftIndex - rightIndex;
    });
    const totalWeight = rarities.reduce((total, rarity) => total + (SPIN_RARITY_WEIGHTS[rarity] || 0), 0);
    const fields = [];

    for (const rarity of rarities) {
        const entries = table.filter(([entryRarity]) => entryRarity === rarity);
        const rarityChance = totalWeight > 0
            ? ((SPIN_RARITY_WEIGHTS[rarity] || 0) / totalWeight) * 100
            : 0;
        const resultChance = rarityChance / entries.length;
        let value = '';
        for (const [, result] of entries) {
            const line = `• **${result}**\n${resultChance.toFixed(2)}% chance`;
            if (value && `${value}\n${line}`.length > 1000) {
                fields.push({ name: `${rarity} · ${rarityChance.toFixed(2)}%`, value, inline: true });
                value = line;
            } else {
                value = value ? `${value}\n${line}` : line;
            }
        }
        if (value) fields.push({ name: `${rarity} · ${rarityChance.toFixed(2)}%`, value, inline: true });
    }

    const embedPages = [];
    for (let index = 0; index < fields.length; index += 25) {
        embedPages.push(createEmbed({
            title: `${getSpinTypeLabel(config, type)} Spin List${fields.length > 25 ? ` · Page ${Math.floor(index / 25) + 1}` : ''}`,
            description: `**${table.length} possible results**\nEach rarity shows its category chance; each result shows its individual chance.`,
            fields: fields.slice(index, index + 25),
            color: '#7776E8',
        }).setFooter({ text: 'Rarity chances are normalized across the rarities used in this category.' }));
    }
    return embedPages;
}
