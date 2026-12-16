"""Builds data/tips.json: the 'Did you know' list. Every tip is a fact checked against the OSRS Wiki (December 2026).
Fields: id, t (text), k (N = new player, P = pro / surprising), c (category), w (Wiki page),
q (only show if this quest is DONE), nq (only show if NOT done), min / max ({skill: level} bounds), mem (members-only)."""
import json, re, sys

T = []
def tip(t, k, c, w, **kw):
    T.append(dict(t=t, k=k, c=c, w=w, **kw))

# ---------------- Grand Exchange & money ----------------
tip("The GE takes a 2% tax when you sell items worth 50 gp or more, capped at 5M per item. Old school bonds are tax-free.", "N", "Money", "Grand_Exchange")
tip("Part of the GE tax is used to buy items off the market and delete them. It's an item sink that helps fight inflation.", "P", "Money", "Grand_Exchange")
tip("GE buy limits reset 4 hours after your first purchase of that item, and they're per account. Spread a big order over several windows.", "N", "Money", "Grand_Exchange")
tip("Margin check: buy one item at a high price (it fills instantly at the lowest ask), then sell one at a low price (fills at the highest bid). The two prices are the live margin.", "N", "Money", "Flipping")
tip("Shops accept noted items. You don't have to un-note before selling to a general store.", "P", "Money", "Banknote")
tip("Phials in Rimmington un-notes items for 5 coins each, which makes Rimmington a handy spot for player-owned house building.", "P", "Money", "Phials")
tip("Casting High Level Alchemy with a staff of fire equipped means you only need nature runes.", "N", "Money", "High_Level_Alchemy")
tip("Bryophyta's staff has a 1 in 15 chance to save the nature rune on any spell that uses one. That's free alchs over time.", "P", "Money", "Bryophyta's_staff", mem=True)
tip("A bond gives 14 days of membership and can be bought with gold on the GE, so you can pay for membership with in-game gold.", "N", "Money", "Old_school_bond")
tip("Trading with clanmates skips the GE tax and buy limits. Use the Trade board here, and always trade in-game for gold only.", "N", "Clan", "Trading", go=["ctrade", "Trade board"])

# ---------------- Travel ----------------
tip("A ring of dueling teleports to the PvP Arena, Castle Wars and Ferox Enclave. Ferox has a bank and a pool that restores you.", "N", "Travel", "Ring_of_dueling")
tip("A games necklace teleports to Burthorpe, Barbarian Outpost, Corporeal Beast, Tears of Guthix and Wintertodt Camp.", "N", "Travel", "Games_necklace")
tip("An amulet of glory teleports to Edgeville, Karamja, Draynor Village and Al Kharid. Edgeville has a bank right next to the spot.", "N", "Travel", "Amulet_of_glory")
tip("A skills necklace teleports to the Fishing, Mining, Crafting, Cooking, Woodcutting and Farming Guilds.", "N", "Travel", "Skills_necklace", mem=True)
tip("Most teleports stop working above level 20 Wilderness. Jewellery like glories and dueling rings still works up to level 30.", "N", "Travel", "Wilderness")
tip("Finishing the Lumbridge & Draynor Elite Diary lets you use fairy rings without a dramen or lunar staff.", "P", "Travel", "Fairy_ring", mem=True)
tip("The ectophial (from Ghosts Ahoy) is an unlimited teleport to the Ectofuntus in Morytania.", "N", "Travel", "Ectophial", nq="Ghosts Ahoy", mem=True)
tip("The Ardougne cloak 1 (easy Ardougne Diary) gives unlimited teleports to the Ardougne Monastery, where an altar restores your Prayer.", "P", "Travel", "Ardougne_cloak_1", mem=True)
tip("After the Kandarin Hard Diary, the Camelot teleport can drop you at the Seers' Village bank instead.", "P", "Travel", "Camelot_Teleport", mem=True)
tip("Spirit trees (from Tree Gnome Village) let you hop between several spots across the map for free.", "N", "Travel", "Spirit_tree", nq="Tree Gnome Village", mem=True)
tip("With 95 Construction you can build a spirit tree and fairy ring combined in your house garden: two networks from one spot.", "P", "Travel", "Spirit_tree_%26_fairy_ring", mem=True)

# ---------------- Safety & death ----------------
tip("If you die, you keep your 3 most valuable items, or 4 with the Protect Item prayer. If you're skulled, you keep none (1 with Protect Item).", "N", "Safety", "Death")
tip("Outside the Wilderness, your items go to a gravestone for 15 minutes when you die. After that, reclaim them from Death's Office for a fee.", "N", "Safety", "Gravestone")
tip("Attacking another player first in the Wilderness skulls you for 20 minutes. Skulled players lose everything on death.", "N", "Safety", "Skull_(status)")
tip("The Zamorak mage's teleport into the Abyss skulls you, so take only what you can afford to lose.", "P", "Safety", "Abyss", mem=True)
tip("Never accept a 'trust trade' or lend items. Jagex can't return items you hand over in a scam.", "N", "Safety", "Scams")
tip("Random events can be dismissed with no penalty. The genie's lamp gives 10 times your current level in XP for the skill you pick.", "N", "Safety", "Random_events")

# ---------------- Combat ----------------
tip("Protection prayers block 100% of damage from most monsters, but only 40% from other players.", "N", "Combat", "Protection_prayers")
tip("Special attack energy refills 10% every 30 seconds. A lightbearer ring doubles that speed.", "P", "Combat", "Special_attacks")
tip("Cooked karambwans can be eaten in the same game tick as other food, so you can heal a lot at once in an emergency.", "P", "Combat", "Cooked_karambwan", mem=True)
tip("Saradomin brews heal and raise Defence, but they lower your other combat stats. Sip a super restore to bring them back.", "N", "Combat", "Saradomin_brew", mem=True)
tip("A super antifire potion on its own fully blocks dragonfire. A normal antifire needs an anti-dragon shield as well.", "P", "Combat", "Dragonfire", mem=True)
tip("Turning a prayer on and off every game tick ('flicking') can make it use almost no Prayer points.", "P", "Combat", "Prayer_flicking")
tip("The salve amulet (ei) boosts damage against the undead, but it doesn't stack with a slayer helmet. Only the salve counts.", "P", "Combat", "Salve_amulet(ei)", mem=True)
tip("Arclight gives +70% accuracy and damage against demons. It's a great cheap pick for demon tasks.", "P", "Combat", "Arclight", mem=True)
tip("The dragon hunter crossbow gives +30% accuracy and +25% damage against dragons.", "P", "Combat", "Dragon_hunter_crossbow", mem=True)
tip("The Twisted bow hits harder the higher the target's Magic level, which is why it's the best weapon at raids and big bosses.", "P", "Combat", "Twisted_bow", mem=True)
tip("Revenant weapons (Craw's/Webweaver bow, Viggora's/Ursine chainmace) get +50% accuracy and damage, but only in the Wilderness.", "P", "Combat", "Craw's_bow", mem=True)
tip("A smoke battlestaff counts as both an air staff and a fire staff, so it covers both runes for standard spells.", "P", "Combat", "Smoke_battlestaff", mem=True)
tip("Ice Barrage and the rest of the Ancient Magicks come from Desert Treasure I. Barrage needs 94 Magic.", "N", "Combat", "Ancient_Magicks", nq="Desert Treasure I", mem=True)
tip("Vengeance needs 94 Magic and Lunar Diplomacy. It reflects 75% of the next hit you take back at your attacker.", "P", "Combat", "Vengeance", mem=True, min={"Magic": 80})
tip("The fighter torso from Barbarian Assault gives +4 Strength for free. It's a popular body before Bandos.", "N", "Combat", "Fighter_torso", mem=True)
tip("Get a dragon defender at the Warriors' Guild. To enter you need Attack plus Strength of 130, or 99 in either one.", "N", "Combat", "Dragon_defender", mem=True)
tip("Void Knight equipment from Pest Control needs 42 in every combat skill and 22 Prayer.", "N", "Combat", "Void_Knight_equipment", mem=True)
tip("Barrows gloves are best in slot for many players. Buy them for 130K from the Culinaromancer's chest after Recipe for Disaster.", "N", "Combat", "Barrows_gloves", nq="Recipe for Disaster", mem=True)
tip("You can claim Barrows gloves from the Culinaromancer's chest in the Lumbridge Castle basement for 130K (104K with the Elite Lumbridge Diary).", "P", "Combat", "Barrows_gloves", q="Recipe for Disaster", mem=True)
tip("Ava's accumulator picks up most of your arrows automatically. Get it from Ava after Animal Magnetism for 999 coins and 75 steel arrows.", "N", "Combat", "Ava's_accumulator", nq="Animal Magnetism", mem=True)
tip("The dragon scimitar is locked behind Monkey Madness I. It's one of the best mid-level training weapons.", "N", "Combat", "Dragon_scimitar", nq="Monkey Madness I", mem=True)
tip("Waterfall Quest takes a new account from level 1 to 30 in both Attack and Strength.", "N", "Questing", "Waterfall_Quest", nq="Waterfall Quest", mem=True, max={"Attack": 29})

# ---------------- Slayer ----------------
tip("Getting a task from Turael cancels your current task for free, but it resets your task streak.", "P", "Slayer", "Turael")
tip("The slayer helmet unlock costs 400 Slayer points and needs 55 Crafting to make. It combines a black mask, earmuffs and more into one slot.", "N", "Slayer", "Slayer_helmet", mem=True)
tip("A bracelet of slaughter has a 25% chance for a kill not to count against your task. An expeditious bracelet has a 25% chance to count an extra kill.", "P", "Slayer", "Bracelet_of_slaughter", mem=True)
tip("Konar's tasks drop brimstone keys, which open a chest with good loot.", "P", "Slayer", "Brimstone_key", mem=True)
tip("Krystilia gives Wilderness tasks, and Wilderness slayer monsters can drop Larran's keys.", "P", "Slayer", "Larran's_key", mem=True)
tip("A dwarf multicannon (from the Dwarf Cannon quest) is a huge speed-up for Slayer in multi-combat areas.", "N", "Slayer", "Dwarf_multicannon", mem=True)

# ---------------- Skilling ----------------
tip("Bones give 4x XP at the Ectofuntus and 3.5x at a gilded altar with two lit burners. The Wilderness chaos altar gives 3.5x with a 50% chance to save the bone.", "P", "Skilling", "Prayer_training", mem=True)
tip("Full rogue equipment doubles your pickpocket loot.", "P", "Skilling", "Rogue_equipment", mem=True)
tip("A dodgy necklace has a 25% chance to stop you being caught when pickpocketing.", "N", "Skilling", "Dodgy_necklace", mem=True)
tip("Blackjacking in Pollnivneach is one of the fastest ways to train Thieving. It needs The Feud.", "P", "Skilling", "Blackjacking", mem=True, min={"Thieving": 45})
tip("Each full skilling outfit (lumberjack, angler, prospector, pyromancer, carpenter's, farmer's) gives +2.5% XP in its skill.", "N", "Skilling", "Skilling_outfits", mem=True)
tip("The full graceful outfit costs 260 marks of grace. It makes you lighter and restores run energy 30% faster.", "N", "Skilling", "Graceful_outfit", mem=True)
tip("A stamina potion cuts run energy drain by 70% for 2 minutes.", "N", "Skilling", "Stamina_potion", mem=True)
tip("Barbarian fishing trains Strength and Agility as well as Fishing.", "P", "Skilling", "Barbarian_Fishing", mem=True)
tip("Below 60 Smithing, the Blast Furnace costs 2,500 coins per 10 minutes. At 60 it's free.", "N", "Skilling", "Blast_Furnace", mem=True)
tip("Goldsmith gauntlets (from Family Crest) raise gold bar XP from 22.5 to about 56.2 each at the Blast Furnace.", "P", "Skilling", "Goldsmith_gauntlets", mem=True)
tip("Ice gloves let you take bars straight off the Blast Furnace without cooling them first.", "N", "Skilling", "Ice_gloves", mem=True)
tip("A coal bag holds 27 coal, which effectively doubles your ore per trip.", "N", "Skilling", "Coal_bag", mem=True)
tip("The Hosidius kitchen range gives you a 5% better chance not to burn food after the easy Kourend & Kebos Diary, and 10% after the elite one.", "P", "Skilling", "Hosidius_Kitchen", mem=True)
tip("Cooking gauntlets (from Family Crest) lower the burn chance for lobsters, swordfish, monkfish, sharks and anglerfish.", "P", "Skilling", "Cooking_gauntlets", mem=True)
tip("An amulet of chemistry gives a 5% chance to make a 4-dose potion instead of 3.", "P", "Skilling", "Amulet_of_chemistry", mem=True)
tip("Herbs take 80 minutes to grow. Run all your herb patches every 80 minutes for steady profit.", "N", "Skilling", "Herb_patch", mem=True)
tip("The Troll Stronghold and Weiss herb patches never get diseased.", "P", "Skilling", "Herb_patch", mem=True)
tip("Pay the farmer near a tree patch and it's protected from disease.", "N", "Skilling", "Farming", mem=True)
tip("Birdhouses on Fossil Island fill up in about 50 minutes and give Hunter XP and bird nests while you're away.", "P", "Skilling", "Birdhouse_trapping", mem=True)
tip("Tears of Guthix gives free XP once a week to your lowest-XP skill.", "N", "Skilling", "Tears_of_Guthix_(minigame)", q="Tears of Guthix", mem=True)
tip("Tears of Guthix unlocks a free XP minigame you can play once a week.", "N", "Skilling", "Tears_of_Guthix", nq="Tears of Guthix", mem=True)
tip("Managing Miscellania gathers resources for you every day. Keep the kingdom's approval up to get the most.", "P", "Skilling", "Managing_Miscellania", q="Throne of Miscellania", mem=True)
tip("Red chinchompas need 63 Hunter and are a popular, profitable way to train.", "N", "Skilling", "Carnivorous_chinchompa", mem=True, min={"Hunter": 50})
tip("Runecrafting through the Abyss needs the Enter the Abyss miniquest, and it's much faster than walking to most altars.", "P", "Skilling", "Abyss", mem=True)
tip("Most members' runes need pure essence. Rune essence only works for the basic elemental, mind and body runes.", "N", "Skilling", "Pure_essence", mem=True)
tip("A rune pouch holds 3 kinds of runes and saves inventory space. The divine rune pouch holds 4.", "N", "Skilling", "Rune_pouch", mem=True)
tip("A demon butler in your house can fetch and un-note planks from your bank, which makes Construction much faster.", "P", "Skilling", "Demon_butler", mem=True)
tip("An ornate rejuvenation pool in your house restores Hitpoints, Prayer, run energy and special attack in one step.", "P", "Skilling", "Ornate_rejuvenation_pool", mem=True)
tip("Every skill cape gives a +1 boost to its skill, and many have a useful perk or teleport too.", "N", "Skilling", "Cape_of_Accomplishment")
tip("Varrock armour gives a chance to mine an extra ore and smith an extra bar.", "P", "Skilling", "Varrock_armour", mem=True)
tip("Zaff in Varrock sells discounted battlestaves every day once you've done the Varrock Diary.", "P", "Money", "Zaff", mem=True)
tip("The Elder Chaos druids near the Wilderness chaos altar un-note bones for 50 coins each.", "P", "Skilling", "Elder_Chaos_druid", mem=True)

# ---------------- Quests that unlock things ----------------
tip("Lost City unlocks the dragon dagger and dragon longsword, and gives you access to Zanaris.", "N", "Questing", "Lost_City", nq="Lost City", mem=True)
tip("Dragon Slayer I lets you wear a rune platebody and green dragonhide bodies.", "N", "Questing", "Dragon_Slayer_I", nq="Dragon Slayer I")
tip("Priest in Peril opens up Morytania: Barrows, Slayer Tower and more.", "N", "Questing", "Priest_in_Peril", nq="Priest in Peril", mem=True)
tip("Bone Voyage gets you to Fossil Island: birdhouses, Volcanic Mine and wyverns.", "N", "Questing", "Bone_Voyage", nq="Bone Voyage", mem=True)
tip("The Fremennik Isles unlocks the Helm of Neitiznot, a great helmet for its price.", "N", "Questing", "The_Fremennik_Isles", nq="The Fremennik Isles", mem=True)
tip("Song of the Elves opens Prifddinas and the Gauntlet.", "P", "Questing", "Song_of_the_Elves", nq="Song of the Elves", mem=True)
tip("Dragon Slayer II unlocks Vorkath, one of the most popular money-makers in the game.", "P", "Questing", "Dragon_Slayer_II", nq="Dragon Slayer II", mem=True)
tip("Children of the Sun opens Varlamore: the Fortis Colosseum, the Hueycoatl and more.", "N", "Questing", "Children_of_the_Sun", nq="Children of the Sun", mem=True)
tip("Recipe for Disaster unlocks Barrows gloves and the Culinaromancer's chest, a shop full of food and gear.", "N", "Questing", "Recipe_for_Disaster", nq="Recipe for Disaster", mem=True)
tip("Kourend favour was removed in January 2024. Old guides that tell you to grind favour are out of date.", "P", "Questing", "Kourend_Favour")
tip("Many quests let you choose which skill gets the XP. Pick carefully if you're building a pure.", "P", "Questing", "Quest_experience_rewards")
tip("The Quest Helper plugin in RuneLite highlights every step of a quest on screen.", "N", "Questing", "RuneLite")

# ---------------- Clan & group play ----------------
tip("Raids like the Chambers of Xeric, Tombs of Amascut and Theatre of Blood have no entry requirements. You can learn them together.", "N", "Clan", "Raids", mem=True)
tip("Group bosses usually drop one big item for the team. A split means whoever gets it sells it and pays everyone a share. Loot splits here does the math.", "N", "Clan", "", go=["csplit", "Loot splits"])
tip("Two clanmates flipping the same item drive the buy price up for both. Claim your flips on the plan so the clan spreads out.", "P", "Clan", "Flipping", go=["plan", "Flip plan"])

out = []
for i, t in enumerate(T):
    t = {k: v for k, v in t.items() if v not in (None, "")}
    t["id"] = "t%03d" % (i + 1)
    out.append(t)
json.dump({"updated": sys.argv[1] if len(sys.argv) > 1 else "", "tips": out}, open("data/tips.json", "w"), indent=0, ensure_ascii=False)
print(len(out), "tips")
